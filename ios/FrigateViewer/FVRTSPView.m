#import <MobileVLCKit/MobileVLCKit.h>
#import "FVStreamHost.h"

// Shared by both live transports. Access is confined to UIKit's main thread.
// Weak hosts avoid retaining credentials, offscreen players or React views.
static NSHashTable<FVStreamHost *> *FVDashboardStreams;

@implementation FVStreamHost {
  Class _playerClass;
  UIView<FVStreamPlayer> *_stream;
  BOOL _active;
  BOOL _handedOff;
  BOOL _hasFrame;
  BOOL _audio;
}

- (instancetype)initWithPlayerClass:(Class<FVStreamPlayer>)playerClass
{
  if ((self = [super initWithFrame:CGRectZero])) {
    _playerClass = playerClass;
    _muted = YES;
    _active = UIApplication.sharedApplication.applicationState == UIApplicationStateActive;
    if (!FVDashboardStreams) FVDashboardStreams = NSHashTable.weakObjectsHashTable;
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:self selector:@selector(resignActive:)
                   name:UIApplicationWillResignActiveNotification object:nil];
    [center addObserver:self selector:@selector(becomeActive:)
                   name:UIApplicationDidBecomeActiveNotification object:nil];
  }
  return self;
}

- (void)resignActive:(NSNotification *)notification
{
  _active = NO;
  [self disconnect];
}

- (void)becomeActive:(NSNotification *)notification
{
  _active = YES;
  [self setNeedsLayout];
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  if (self.window) [self setNeedsLayout];
  else [self disconnect];
}

- (void)setUri:(NSString *)uri
{
  if (_uri == uri || [_uri isEqualToString:uri]) return;
  [self disconnect];
  _uri = [uri copy];
  _handedOff = NO;
}

- (void)setAuthorization:(NSString *)authorization
{
  if (_authorization == authorization || [_authorization isEqualToString:authorization]) return;
  [self disconnect];
  _authorization = [authorization copy];
  _handedOff = NO;
}

- (void)setDashboard:(BOOL)dashboard
{
  if (_dashboard == dashboard) return;
  [self disconnect];
  _dashboard = dashboard;
}

- (void)didSetProps:(NSArray<NSString *> *)changed
{
  if ([changed containsObject:@"muted"]) _stream.muted = _dashboard || _muted;
  [self setNeedsLayout];
}

- (void)disconnect
{
  [FVDashboardStreams removeObject:self];
  _stream.onStreamState = nil;
  [_stream stopStream];
  [_stream removeFromSuperview];
  _stream = nil;
  _hasFrame = NO;
}

- (void)dealloc
{
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [self disconnect];
}

- (void)relay:(NSDictionary *)event
{
  if (!_stream) return;
  if ([event[@"state"] isEqual:@"frame"]) {
    _hasFrame = YES;
    _audio = [event[@"audio"] boolValue];
  } else if ([event[@"state"] isEqual:@"error"] || [event[@"state"] isEqual:@"ended"]) {
    // Failed or ended players are never offered to another host.
    [FVDashboardStreams removeObject:self];
    _stream.onStreamState = nil;
  }
  if (_onStreamState) _onStreamState(event);
}

- (void)adoptDashboardStream
{
  for (FVStreamHost *card in FVDashboardStreams.allObjects) {
    if (!card.dashboard || !card->_stream || card.window != self.window ||
        card->_playerClass != _playerClass ||
        ![card.uri isEqualToString:_uri] ||
        !(card.authorization == _authorization || [card.authorization isEqualToString:_authorization])) {
      continue;
    }
    [FVDashboardStreams removeObject:card];
    _stream = card->_stream;
    _hasFrame = card->_hasFrame;
    _audio = card->_audio;
    // Relinquish before reparenting. The old card may still receive layout
    // updates and will eventually detach during the modal animation.
    card->_stream = nil;
    card->_handedOff = YES;
    break;
  }
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  if (!_active || _handedOff || !self.window || CGRectIsEmpty(self.bounds) ||
      !_uri.length || !_onStreamState) return;
  if (_stream) {
    _stream.frame = self.bounds;
    return;
  }
  if (!_dashboard) [self adoptDashboardStream];
  BOOL reusedFrame = _hasFrame;
  if (!_stream) {
    _stream = [[_playerClass alloc] initWithFrame:self.bounds];
    _stream.uri = _uri;
    if ([_stream respondsToSelector:@selector(setAuthorization:)]) {
      _stream.authorization = _authorization;
    }
  }
  __weak typeof(self) weakSelf = self;
  _stream.onStreamState = ^(NSDictionary *event) { [weakSelf relay:event]; };
  _stream.frame = self.bounds;
  _stream.userInteractionEnabled = !_dashboard;
  [self addSubview:_stream];
  _stream.muted = _dashboard || _muted;
  if (_dashboard && _stream.onStreamState) [FVDashboardStreams addObject:self];
  if (reusedFrame) _onStreamState(@{@"state":@"reused", @"audio":@(_audio)});
}

@end

@interface FVRTSPView : UIView <FVStreamPlayer, UIScrollViewDelegate, VLCMediaPlayerDelegate>
@property(nonatomic, copy) NSString *uri;
@property(nonatomic) BOOL muted;
@property(nonatomic, copy) RCTDirectEventBlock onStreamState;
@end

@implementation FVRTSPView {
  UIScrollView *_scroll;
  UIView *_surface;
  VLCMediaPlayer *_player;
  NSTimer *_timer;
  NSInteger _displayed;
  NSInteger _decoded;
  BOOL _finished;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _muted = YES;
    self.backgroundColor = UIColor.blackColor;
    _scroll = [[UIScrollView alloc] initWithFrame:self.bounds];
    _scroll.delegate = self;
    _scroll.maximumZoomScale = 4;
    _scroll.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    _scroll.showsHorizontalScrollIndicator = NO;
    _scroll.showsVerticalScrollIndicator = NO;
    _scroll.delaysContentTouches = NO;
    [self addSubview:_scroll];
  }
  return self;
}

- (void)setMuted:(BOOL)muted
{
  _muted = muted;
  _player.audio.muted = muted;
}

- (UIView *)viewForZoomingInScrollView:(UIScrollView *)scrollView
{
  return _surface;
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  if (!_onStreamState || !self.window || CGRectIsEmpty(self.bounds)) return;
  if (!CGSizeEqualToSize(_scroll.bounds.size, self.bounds.size)) {
    _scroll.zoomScale = 1;
    _scroll.frame = self.bounds;
    _surface.frame = (CGRect){CGPointZero, self.bounds.size};
    _scroll.contentSize = self.bounds.size;
  }
  if (!_player && !_finished && _uri.length) [self startStream];
}

- (void)startStream
{
  NSURL *url = [NSURL URLWithString:_uri];
  if (![url.scheme.lowercaseString isEqualToString:@"rtsp"] || !url.host.length ||
      url.user || url.password || url.path.length < 2) {
    [self finishWithState:@"error"];
    return;
  }

  // Keep VLC's strongly retained drawable independent of the React view.
  _surface = [[UIView alloc] initWithFrame:(CGRect){CGPointZero, self.bounds.size}];
  _surface.userInteractionEnabled = NO;
  [_scroll addSubview:_surface];
  _scroll.contentSize = self.bounds.size;

  // Leave decoder selection automatic so VideoToolbox can fall back to software.
  VLCMedia *media = [VLCMedia mediaWithURL:url];
  [media addOption:@":rtsp-tcp"];
  [media addOption:@":network-caching=250"];
  _player = [[VLCMediaPlayer alloc] initWithOptions:@[
    @"--quiet", @"--stats", @"--no-video-title-show"
  ]];
  if (!media || !_player) {
    [self finishWithState:@"error"];
    return;
  }
  _player.drawable = _surface;
  _player.scaleFactor = 0;
  _player.delegate = self;
  _player.media = media;
  _player.audio.muted = _muted;
  [_player play];

  _displayed = _decoded = 0;
  __weak typeof(self) weakSelf = self;
  _timer = [NSTimer timerWithTimeInterval:0.25 repeats:YES block:^(NSTimer *timer) {
    [weakSelf checkFrames];
  }];
  [NSRunLoop.mainRunLoop addTimer:_timer forMode:NSRunLoopCommonModes];
}

- (void)checkFrames
{
  // RTSP can report Playing with a moving clock even when video has stalled.
  VLCMedia *media = _player.media;
  NSInteger displayed = media.numberOfDisplayedPictures;
  NSInteger decoded = media.numberOfDecodedVideoBlocks;
  BOOL newPicture = displayed > _displayed;
  BOOL newDecodedFrame = !_displayed && decoded > _decoded && _player.hasVideoOut;
  if (!newPicture && !newDecodedFrame) return;

  _displayed = displayed;
  _decoded = decoded;
  _timer.fireDate = [NSDate dateWithTimeIntervalSinceNow:1];
  [self emitState:@"frame"];
}

- (void)mediaPlayerStateChanged:(NSNotification *)notification
{
  VLCMediaPlayer *player = notification.object;
  VLCMediaPlayerState state = player.state;
  dispatch_async(dispatch_get_main_queue(), ^{
    if (player != self->_player) return;
    if (state == VLCMediaPlayerStateError) {
      [self finishWithState:@"error"];
    } else if (state == VLCMediaPlayerStateEnded ||
               (state == VLCMediaPlayerStateStopped && (self->_displayed || self->_decoded))) {
      [self finishWithState:@"ended"];
    } else if (state == VLCMediaPlayerStatePlaying || state == VLCMediaPlayerStateESAdded) {
      // Audio output can be created after play, and again on track changes.
      player.audio.muted = self->_muted;
    }
  });
}

- (void)emitState:(NSString *)state
{
  if (_onStreamState) {
    BOOL audio = _player && (_player.currentAudioTrackIndex >= 0 ||
                             _player.media.numberOfDecodedAudioBlocks > 0);
    _onStreamState(@{@"state": state, @"audio": @(audio)});
  }
}

- (void)finishWithState:(NSString *)state
{
  _finished = YES;
  [self emitState:state];
  [self stopStream];
}

- (void)stopStream
{
  [_timer invalidate];
  _timer = nil;
  VLCMediaPlayer *player = _player;
  _player = nil;
  player.delegate = nil;
  _scroll.zoomScale = 1;
  [_surface removeFromSuperview];
  _surface = nil;
  if (!player) return;
  player.audio.muted = YES;
  // RTSP teardown can wait on a dead peer. A new stream gets its own surface.
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    [player stop];
    dispatch_async(dispatch_get_main_queue(), ^{
      player.drawable = nil;
    });
  });
}

- (void)dealloc
{
  _scroll.delegate = nil;
  [self stopStream];
}

@end

@interface FVRTSPViewManager : RCTViewManager
@end

@implementation FVRTSPViewManager

RCT_EXPORT_MODULE(FVRTSPView)
RCT_EXPORT_VIEW_PROPERTY(uri, NSString)
RCT_EXPORT_VIEW_PROPERTY(dashboard, BOOL)
RCT_EXPORT_VIEW_PROPERTY(muted, BOOL)
RCT_EXPORT_VIEW_PROPERTY(onStreamState, RCTDirectEventBlock)

+ (BOOL)requiresMainQueueSetup
{
  return YES;
}

- (UIView *)view
{
  return [[FVStreamHost alloc] initWithPlayerClass:FVRTSPView.class];
}

@end
