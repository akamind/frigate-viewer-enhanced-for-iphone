#import <React/RCTViewManager.h>

// The React view owns the component tag. Only its native player moves between
// hosts, so future callbacks always use the receiving host's event handler.
@protocol FVStreamPlayer <NSObject>
@property(nonatomic, copy) NSString *uri;
@property(nonatomic) BOOL muted;
@property(nonatomic, copy) RCTDirectEventBlock onStreamState;
- (void)stopStream;
@optional
@property(nonatomic, copy) NSString *authorization;
@end

@interface FVStreamHost : UIView
@property(nonatomic, copy) NSString *uri;
@property(nonatomic, copy) NSString *authorization;
@property(nonatomic) BOOL dashboard;
@property(nonatomic) BOOL muted;
@property(nonatomic, copy) RCTDirectEventBlock onStreamState;
- (instancetype)initWithPlayerClass:(Class<FVStreamPlayer>)playerClass;
@end
