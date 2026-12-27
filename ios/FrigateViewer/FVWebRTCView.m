#import "FVStreamHost.h"
#import <WebKit/WebKit.h>

// Keep the Frigate connection (including cookies and HTTP Basic) out of the
// document. WebKit only deals with the local receive-only peer and playback.
@interface FVWebRTCView : UIView <FVStreamPlayer, WKScriptMessageHandler, WKNavigationDelegate, NSURLSessionWebSocketDelegate>
@property(nonatomic, copy) NSString *uri;
@property(nonatomic, copy) NSString *authorization;
@property(nonatomic) BOOL muted;
@property(nonatomic, copy) RCTDirectEventBlock onStreamState;
@end

@implementation FVWebRTCView {
  NSURLSession *_session;
  NSURLSessionWebSocketTask *_task;
  WKWebView *_web;
  BOOL _started;
  BOOL _hasFrame;
  BOOL _mse;
}

- (instancetype)initWithFrame:(CGRect)frame {
  if ((self = [super initWithFrame:frame])) {
    _muted = YES;
    self.backgroundColor = UIColor.blackColor;
    self.clipsToBounds = YES;
  }
  return self;
}

- (void)setMuted:(BOOL)muted {
  _muted = muted;
  [self applyMute];
}

- (void)layoutSubviews {
  [super layoutSubviews];
  _web.frame = self.bounds;
  if (_started || !self.window || CGRectIsEmpty(self.bounds) || !_uri.length || !_onStreamState) return;
  _started = YES;
  NSURL *url = [NSURL URLWithString:_uri];
  if (!url.host.length || url.user || url.password ||
      !([url.scheme isEqual:@"ws"] || [url.scheme isEqual:@"wss"])) {
    [self fail:0];
    return;
  }
  NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url];
  request.timeoutInterval = 10;
  NSURLComponents *origin = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  origin.scheme = [url.scheme isEqual:@"wss"] ? @"https" : @"http";
  origin.path = @"";
  origin.query = nil;
  [request setValue:origin.string forHTTPHeaderField:@"Origin"];
  if (_authorization.length) {
    [request setValue:_authorization forHTTPHeaderField:@"Authorization"];
  }
  NSURLSessionConfiguration *config = NSURLSessionConfiguration.ephemeralSessionConfiguration;
  config.HTTPCookieStorage = NSHTTPCookieStorage.sharedHTTPCookieStorage;
  NSURLComponents *http = [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO];
  http.scheme = origin.scheme;
  NSArray *cookies = [config.HTTPCookieStorage cookiesForURL:http.URL];
  NSString *cookie = [NSHTTPCookie requestHeaderFieldsWithCookies:cookies][@"Cookie"];
  if (cookie) [request setValue:cookie forHTTPHeaderField:@"Cookie"];
  _session = [NSURLSession sessionWithConfiguration:config delegate:self delegateQueue:NSOperationQueue.mainQueue];
  _task = [_session webSocketTaskWithRequest:request];
  _mse = [url.path hasSuffix:@"/live/mse/api/ws"];
  _task.maximumMessageSize = _mse ? 4 * 1024 * 1024 : 256 * 1024;
  [_task resume];
}

- (void)applyMute {
  [_web evaluateJavaScript:_muted ? @"setMuted(true)" : @"setMuted(false)" completionHandler:nil];
}

- (void)stopStream {
  _started = NO;
  _hasFrame = NO;
  [_task cancelWithCloseCode:NSURLSessionWebSocketCloseCodeNormalClosure reason:nil];
  _task = nil;
  [_session invalidateAndCancel];
  _session = nil;
  [_web.configuration.userContentController removeScriptMessageHandlerForName:@"live"];
  [_web evaluateJavaScript:@"stop()" completionHandler:nil];
  _web.navigationDelegate = nil;
  [_web removeFromSuperview];
  _web = nil;
}

- (void)fail:(NSInteger)status {
  if (!_started) return;
  [self stopStream];
  if (_onStreamState) _onStreamState(@{@"state":@"error", @"status":@(status)});
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task
    willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request
    completionHandler:(void (^)(NSURLRequest *))completionHandler {
  completionHandler(nil);
}

- (void)URLSession:(NSURLSession *)session webSocketTask:(NSURLSessionWebSocketTask *)task
    didOpenWithProtocol:(NSString *)protocol {
  if (task != _task) return;
  if (_onStreamState) _onStreamState(@{@"state":@"socket"});
  NSString *path = [NSBundle.mainBundle pathForResource:@"FVWebRTC" ofType:@"html"];
  NSString *page = [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:nil];
  if (!page.length) { [self fail:0]; return; }
  if (_mse) page = [page stringByReplacingOccurrencesOfString:@"const useMSE = false;" withString:@"const useMSE = true;"];
  WKWebViewConfiguration *config = [WKWebViewConfiguration new];
  config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
  config.allowsInlineMediaPlayback = YES;
  config.allowsPictureInPictureMediaPlayback = NO;
  config.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
  [config.userContentController addScriptMessageHandler:self name:@"live"];
  _web = [[WKWebView alloc] initWithFrame:self.bounds configuration:config];
  _web.navigationDelegate = self;
  _web.opaque = NO;
  _web.backgroundColor = UIColor.blackColor;
  _web.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
  _web.scrollView.bounces = NO;
  [self addSubview:_web];
  [_web loadHTMLString:page baseURL:[NSURL URLWithString:@"https://localhost/"]];
  [self receive:task];
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *)error {
  if (task == _task && (_mse || !_hasFrame)) [self fail:((NSHTTPURLResponse *)task.response).statusCode];
}

- (void)URLSession:(NSURLSession *)session webSocketTask:(NSURLSessionWebSocketTask *)task
    didCloseWithCode:(NSURLSessionWebSocketCloseCode)closeCode reason:(NSData *)reason {
  if (task == _task && (_mse || !_hasFrame)) [self fail:0];
}

- (void)receive:(NSURLSessionWebSocketTask *)task {
  __weak typeof(self) weakSelf = self;
  [task receiveMessageWithCompletionHandler:^(NSURLSessionWebSocketMessage *message, NSError *error) {
    dispatch_async(dispatch_get_main_queue(), ^{
      FVWebRTCView *view = weakSelf;
      if (!view || view->_task != task) return;
      if (error || !message) {
        if (view->_mse || !view->_hasFrame) [view fail:((NSHTTPURLResponse *)task.response).statusCode];
        return;
      }
      // The authenticated socket stays in native code. Send one fragment at a
      // time and let WebKit drain its SourceBuffer before reading the next.
      NSString *kind, *payload;
      if (view->_mse && message.type == NSURLSessionWebSocketMessageTypeData) {
        kind = @"fragment";
        payload = [message.data base64EncodedStringWithOptions:0];
      } else {
        NSData *data = message.data ?: [message.string dataUsingEncoding:NSUTF8StringEncoding];
        NSDictionary *signal = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
        if (![signal isKindOfClass:NSDictionary.class] || [signal[@"type"] isEqual:@"error"]) {
          [view fail:0]; return;
        }
        NSArray *allowed = view->_mse ? @[@"mse"] : @[@"webrtc/answer", @"webrtc/candidate"];
        if (![allowed containsObject:signal[@"type"]] || ![signal[@"value"] isKindOfClass:NSString.class]) {
          [view receive:task];
          return;
        }
        kind = signal[@"type"];
        payload = signal[@"value"];
        if (![kind isEqual:@"webrtc/candidate"] && view.onStreamState)
          view.onStreamState(@{@"state":@"negotiated"});
      }
      [view->_web callAsyncJavaScript:@"await receive(kind, payload)"
          arguments:@{@"kind":kind, @"payload":payload}
          inFrame:nil inContentWorld:WKContentWorld.pageWorld
          completionHandler:^(id value, NSError *failure) {
            FVWebRTCView *current = weakSelf;
            if (!current || current->_task != task) return;
            if (failure) [current fail:0];
            else [current receive:task];
          }];
    });
  }];
}

- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
  if (message.webView != _web || !message.frameInfo.isMainFrame ||
      ![message.body isKindOfClass:NSDictionary.class]) return;
  NSDictionary *body = message.body;
  NSString *type = body[@"type"];
  if ([type isEqual:@"frame"]) {
    if (!_hasFrame) [self applyMute];
    _hasFrame = YES;
    if (_onStreamState) _onStreamState(@{@"state":@"frame", @"audio":@([body[@"value"] boolValue])});
  } else if ([type isEqual:@"unsupported"]) {
    if (_onStreamState) _onStreamState(@{@"state":@"unsupported"});
    [self stopStream];
  } else if ([type isEqual:@"error"]) {
    [self fail:0];
  } else if ([@[@"mse", @"webrtc/offer", @"webrtc/candidate"] containsObject:type]) {
    NSData *data = [NSJSONSerialization dataWithJSONObject:body options:0 error:nil];
    NSString *text = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    __weak typeof(self) weakSelf = self;
    NSURLSessionWebSocketTask *task = _task;
    [task sendMessage:[[NSURLSessionWebSocketMessage alloc] initWithString:text] completionHandler:^(NSError *error) {
      if (error) dispatch_async(dispatch_get_main_queue(), ^{
        FVWebRTCView *view = weakSelf;
        if (view && view->_task == task && !view->_hasFrame) [view fail:0];
      });
    }];
  }
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView {
  if (webView == _web) [self fail:0];
}
@end

@interface FVWebRTCViewManager : RCTViewManager
@end
@implementation FVWebRTCViewManager
RCT_EXPORT_MODULE(FVWebRTCView)
RCT_EXPORT_VIEW_PROPERTY(uri, NSString)
RCT_EXPORT_VIEW_PROPERTY(authorization, NSString)
RCT_EXPORT_VIEW_PROPERTY(dashboard, BOOL)
RCT_EXPORT_VIEW_PROPERTY(muted, BOOL)
RCT_EXPORT_VIEW_PROPERTY(onStreamState, RCTDirectEventBlock)
- (UIView *)view { return [[FVStreamHost alloc] initWithPlayerClass:FVWebRTCView.class]; }
@end
