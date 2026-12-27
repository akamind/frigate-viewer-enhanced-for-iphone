#import <AVKit/AVKit.h>
#import <ImageIO/ImageIO.h>
#import <React/RCTViewManager.h>

// Decode only the requested live preview size, off the main thread.
static CMSampleBufferRef FVCreateFrame(NSData *data) CF_RETURNS_RETAINED
{
  if (data.length < 3 || memcmp(data.bytes, "\xff\xd8\xff", 3)) return NULL;
  CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)data, NULL);
  if (!source) return NULL;
  NSDictionary *options = @{
    (__bridge NSString *)kCGImageSourceCreateThumbnailFromImageAlways: @YES,
    (__bridge NSString *)kCGImageSourceCreateThumbnailWithTransform: @YES,
    (__bridge NSString *)kCGImageSourceThumbnailMaxPixelSize: @720,
  };
  CGImageRef image = CGImageSourceCreateThumbnailAtIndex(source, 0, (__bridge CFDictionaryRef)options);
  CFRelease(source);
  if (!image) return NULL;

  size_t width = CGImageGetWidth(image), height = CGImageGetHeight(image);
  NSDictionary *attributes = @{(__bridge NSString *)kCVPixelBufferIOSurfacePropertiesKey: @{}};
  CVPixelBufferRef pixels = NULL;
  CVPixelBufferCreate(NULL, width, height, kCVPixelFormatType_32BGRA,
                      (__bridge CFDictionaryRef)attributes, &pixels);
  if (!pixels || CVPixelBufferLockBaseAddress(pixels, 0) != kCVReturnSuccess) {
    CGImageRelease(image);
    CVPixelBufferRelease(pixels);
    return NULL;
  }
  CGColorSpaceRef space = CGColorSpaceCreateDeviceRGB();
  CGContextRef context = CGBitmapContextCreate(CVPixelBufferGetBaseAddress(pixels),
      width, height, 8, CVPixelBufferGetBytesPerRow(pixels), space,
      (CGBitmapInfo)kCGBitmapByteOrder32Little | (CGBitmapInfo)kCGImageAlphaPremultipliedFirst);
  CGColorSpaceRelease(space);
  if (context) {
    CGContextDrawImage(context, CGRectMake(0, 0, width, height), image);
    CGContextRelease(context);
  }
  CGImageRelease(image);
  CVPixelBufferUnlockBaseAddress(pixels, 0);

  CMSampleBufferRef frame = NULL;
  CMVideoFormatDescriptionRef format = NULL;
  if (context && CMVideoFormatDescriptionCreateForImageBuffer(NULL, pixels, &format) == noErr) {
    // The display layer uses the host clock when no custom timebase is set.
    CMSampleTimingInfo timing = {CMTimeMake(1, 4), CMClockGetTime(CMClockGetHostTimeClock()),
                                  kCMTimeInvalid};
    CMSampleBufferCreateReadyWithImageBuffer(NULL, pixels, format, &timing, &frame);
    CFRelease(format);
  }
  CVPixelBufferRelease(pixels);
  if (frame) {
    // A delayed handoff to the main queue must not discard the first frame.
    CFArrayRef attachments = CMSampleBufferGetSampleAttachmentsArray(frame, YES);
    CFMutableDictionaryRef entry = (CFMutableDictionaryRef)CFArrayGetValueAtIndex(attachments, 0);
    CFDictionarySetValue(entry, kCMSampleAttachmentKey_DisplayImmediately, kCFBooleanTrue);
  }
  return frame;
}

// Each request owns its delegate. No response body or credentials are logged.
@interface FVPiPFrameRequest : NSObject <NSURLSessionDataDelegate>
@property(nonatomic, copy) void (^complete)(NSURLSessionTask *, CMSampleBufferRef, NSInteger);
@end

@implementation FVPiPFrameRequest {
  NSMutableData *_data;
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task
    willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request
    completionHandler:(void (^)(NSURLRequest *))completionHandler
{
  // Never forward the server's credentials or follow a login page.
  completionHandler(nil);
}

- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task
    didReceiveData:(NSData *)data
{
  if (!_data) _data = [NSMutableData data];
  if (_data.length + data.length > 4 * 1024 * 1024) {
    [task cancel];
    return;
  }
  [_data appendData:data];
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task
    didCompleteWithError:(NSError *)error
{
  NSInteger status = [(NSHTTPURLResponse *)task.response statusCode];
  CMSampleBufferRef frame = !error && status == 200 ? FVCreateFrame(_data) : NULL;
  dispatch_async(dispatch_get_main_queue(), ^{
    self.complete(task, frame, status);
    if (frame) CFRelease(frame);
  });
}

@end

@interface FVPiPView : UIView <AVPictureInPictureControllerDelegate,
                              AVPictureInPictureSampleBufferPlaybackDelegate>
@property(nonatomic, copy) NSString *uri;
@property(nonatomic, copy) NSString *authorization;
@property(nonatomic, copy) RCTDirectEventBlock onPiPState;
@end

@implementation FVPiPView {
  AVPictureInPictureController *_pip;
  NSURLSession *_session;
  NSURLSessionDataTask *_task;
  NSTimer *_timer;
  NSTimeInterval _deadline;
  NSInteger _lastFailureStatus;
  BOOL _hasFrame, _starting, _started, _paused, _finished;
  AVAudioSessionCategory _oldCategory;
  AVAudioSessionMode _oldMode;
  AVAudioSessionCategoryOptions _oldOptions;
}

+ (Class)layerClass
{
  return AVSampleBufferDisplayLayer.class;
}

- (void)didSetProps:(NSArray<NSString *> *)changed
{
  if ([changed containsObject:@"uri"] || [changed containsObject:@"authorization"]) {
    [self stop];
    _finished = NO;
  }
  [self setNeedsLayout];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (!self.window) [self stop];
  else [self setNeedsLayout];
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  if (_finished || _pip || !self.window || CGRectIsEmpty(self.bounds) || !_onPiPState) return;
  if (![AVPictureInPictureController isPictureInPictureSupported]) {
    [self finish:@"unsupported" status:0];
    return;
  }
  NSURL *url = [NSURL URLWithString:_uri ?: @""];
  if (!url.host.length || url.user || url.password ||
      ![@[@"https", @"http"] containsObject:url.scheme.lowercaseString]) {
    [self finish:@"error" status:0];
    return;
  }

  AVAudioSession *audio = AVAudioSession.sharedInstance;
  _oldCategory = audio.category;
  _oldMode = audio.mode;
  _oldOptions = audio.categoryOptions;
  if (![audio setCategory:AVAudioSessionCategoryPlayback mode:AVAudioSessionModeMoviePlayback
                  options:AVAudioSessionCategoryOptionMixWithOthers error:nil] ||
      ![audio setActive:YES error:nil]) {
    [self finish:@"error" status:0];
    return;
  }

  AVSampleBufferDisplayLayer *display = (AVSampleBufferDisplayLayer *)self.layer;
  display.videoGravity = AVLayerVideoGravityResizeAspect;
  AVPictureInPictureControllerContentSource *source = [[AVPictureInPictureControllerContentSource alloc]
      initWithSampleBufferDisplayLayer:display playbackDelegate:self];
  _pip = [[AVPictureInPictureController alloc] initWithContentSource:source];
  if (!_pip) {
    [self finish:@"unsupported" status:0];
    return;
  }
  _pip.delegate = self;
  _pip.requiresLinearPlayback = YES;

  NSURLSessionConfiguration *config = NSURLSessionConfiguration.ephemeralSessionConfiguration;
  config.HTTPCookieStorage = NSHTTPCookieStorage.sharedHTTPCookieStorage;
  config.URLCredentialStorage = nil;
  config.URLCache = nil;
  config.requestCachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
  config.timeoutIntervalForRequest = 6;
  config.timeoutIntervalForResource = 8;
  _session = [NSURLSession sessionWithConfiguration:config];
  _deadline = NSProcessInfo.processInfo.systemUptime + 12;
  __weak typeof(self) weakSelf = self;
  _timer = [NSTimer timerWithTimeInterval:0.25 repeats:YES block:^(NSTimer *timer) {
    [weakSelf tick];
  }];
  [NSRunLoop.mainRunLoop addTimer:_timer forMode:NSRunLoopCommonModes];
  [self tick];
}

- (void)tick
{
  if (_paused || !_session) return;
  if (NSProcessInfo.processInfo.systemUptime >= _deadline) {
    [self finish:@"error" status:_lastFailureStatus];
    return;
  }
  if (_hasFrame && !_starting && !_started && _pip.isPictureInPicturePossible) {
    _starting = YES;
    [_pip startPictureInPicture];
  }
  if (_task || !_session) return;
  NSURLComponents *url = [NSURLComponents componentsWithString:_uri];
  NSString *query = url.percentEncodedQuery;
  url.percentEncodedQuery = [NSString stringWithFormat:@"%@ts=%.0f",
      query.length ? [query stringByAppendingString:@"&"] : @"",
      NSDate.date.timeIntervalSince1970 * 1000];
  if (!url.URL) {
    [self finish:@"error" status:0];
    return;
  }
  NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url.URL];
  if (_authorization.length) [request setValue:_authorization forHTTPHeaderField:@"Authorization"];
  [request setValue:@"image/jpeg" forHTTPHeaderField:@"Accept"];
  FVPiPFrameRequest *delegate = [FVPiPFrameRequest new];
  __weak typeof(self) weakSelf = self;
  delegate.complete = ^(NSURLSessionTask *task, CMSampleBufferRef frame, NSInteger status) {
    [weakSelf received:frame task:task status:status];
  };
  _task = [_session dataTaskWithRequest:request];
  _task.delegate = delegate;
  [_task resume];
}

- (void)received:(CMSampleBufferRef)frame task:(NSURLSessionTask *)task status:(NSInteger)status
{
  if (task != _task) return;
  _task = nil;
  NSTimeInterval remaining = _deadline - NSProcessInfo.processInfo.systemUptime;
  if (remaining <= 0) {
    [self finish:@"error" status:frame ? _lastFailureStatus : status];
    return;
  }
  if (!frame) {
    // Keep the last image on transient failures. Only fresh frames may extend
    // the watchdog. Authentication errors go straight to the React handler.
    if (status == 0 || status == 200 || status == 408 || (status >= 500 && status < 600)) {
      _lastFailureStatus = status;
      _timer.fireDate = [NSDate dateWithTimeIntervalSinceNow:MIN(1.0, remaining)];
    } else {
      [self finish:@"error" status:status];
    }
    return;
  }
  _lastFailureStatus = 0;
  AVSampleBufferDisplayLayer *display = (AVSampleBufferDisplayLayer *)self.layer;
  id<AVQueuedSampleBufferRendering> renderer = display;
  BOOL failed;
  if (@available(iOS 17.0, *)) {
    renderer = display.sampleBufferRenderer;
    failed = display.sampleBufferRenderer.status == AVQueuedSampleBufferRenderingStatusFailed;
  } else {
    failed = display.status == AVQueuedSampleBufferRenderingStatusFailed;
  }
  if (failed) [renderer flush];
  if (renderer.readyForMoreMediaData) {
    [renderer enqueueSampleBuffer:frame];
    _hasFrame = YES;
    if (_started && !failed) _deadline = NSProcessInfo.processInfo.systemUptime + 10;
  }
  _timer.fireDate = [NSDate dateWithTimeIntervalSinceNow:0.25];
}

- (void)finish:(NSString *)state status:(NSInteger)status
{
  _finished = YES;
  [self stop];
  if (_onPiPState) _onPiPState(status ? @{@"state":state, @"status":@(status)} : @{@"state":state});
}

- (void)stop
{
  [_timer invalidate];
  _timer = nil;
  [_task cancel];
  _task = nil;
  [_session invalidateAndCancel];
  _session = nil;
  _pip.delegate = nil;
  if (_pip.isPictureInPictureActive || _starting) [_pip stopPictureInPicture];
  _pip.contentSource = nil;
  _pip = nil;
  if (_hasFrame) {
    AVSampleBufferDisplayLayer *display = (AVSampleBufferDisplayLayer *)self.layer;
    if (@available(iOS 17.0, *)) {
      [display.sampleBufferRenderer flushWithRemovalOfDisplayedImage:YES completionHandler:nil];
    } else {
      [display flushAndRemoveImage];
    }
  }
  _hasFrame = _starting = _started = _paused = NO;
  _lastFailureStatus = 0;
  if (_oldCategory) {
    AVAudioSession *audio = AVAudioSession.sharedInstance;
    if ([audio.category isEqual:AVAudioSessionCategoryPlayback] &&
        [audio.mode isEqual:AVAudioSessionModeMoviePlayback]) {
      [audio setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
      [audio setCategory:_oldCategory mode:_oldMode options:_oldOptions error:nil];
    }
    _oldCategory = nil;
  }
}

- (void)dealloc
{
  [self stop];
}

- (void)pictureInPictureControllerDidStartPictureInPicture:(AVPictureInPictureController *)pip
{
  if (pip != _pip) return;
  _starting = NO;
  _started = YES;
  _deadline = NSProcessInfo.processInfo.systemUptime + 10;
  if (_onPiPState) _onPiPState(@{@"state":@"started"});
}

- (void)pictureInPictureController:(AVPictureInPictureController *)pip
    failedToStartPictureInPictureWithError:(NSError *)error
{
  if (pip == _pip) [self finish:@"error" status:0];
}

- (void)pictureInPictureControllerDidStopPictureInPicture:(AVPictureInPictureController *)pip
{
  if (pip == _pip) [self finish:@"stopped" status:0];
}

- (void)pictureInPictureController:(AVPictureInPictureController *)pip
    restoreUserInterfaceForPictureInPictureStopWithCompletionHandler:(void (^)(BOOL))complete
{
  complete(pip == _pip && self.window != nil);
}

- (CMTimeRange)pictureInPictureControllerTimeRangeForPlayback:(AVPictureInPictureController *)pip
{
  return CMTimeRangeMake(kCMTimeZero, kCMTimePositiveInfinity);
}

- (BOOL)pictureInPictureControllerIsPlaybackPaused:(AVPictureInPictureController *)pip
{
  return _paused;
}

- (void)pictureInPictureController:(AVPictureInPictureController *)pip setPlaying:(BOOL)playing
{
  if (pip != _pip || !_started || _paused == !playing) return;
  _paused = !playing;
  if (_paused) {
    [_task cancel];
    _task = nil;
    _timer.fireDate = NSDate.distantFuture;
  } else {
    _deadline = NSProcessInfo.processInfo.systemUptime + 10;
    _timer.fireDate = NSDate.date;
  }
  [pip invalidatePlaybackState];
}

- (void)pictureInPictureController:(AVPictureInPictureController *)pip
    didTransitionToRenderSize:(CMVideoDimensions)size
{
  // Frames are already bounded by the preview resolution.
}

- (void)pictureInPictureController:(AVPictureInPictureController *)pip
    skipByInterval:(CMTime)interval completionHandler:(void (^)(void))complete
{
  complete();
}

@end

@interface FVPiPViewManager : RCTViewManager
@end

@implementation FVPiPViewManager
RCT_EXPORT_MODULE(FVPiPView)
RCT_EXPORT_VIEW_PROPERTY(uri, NSString)
RCT_EXPORT_VIEW_PROPERTY(authorization, NSString)
RCT_EXPORT_VIEW_PROPERTY(onPiPState, RCTDirectEventBlock)

+ (BOOL)requiresMainQueueSetup { return YES; }
- (UIView *)view { return [[FVPiPView alloc] initWithFrame:CGRectZero]; }
@end
