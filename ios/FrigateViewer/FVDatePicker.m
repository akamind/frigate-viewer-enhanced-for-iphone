#import <React/RCTViewManager.h>

@interface FVDatePicker : UIView
@property(nonatomic, readonly) UIDatePicker *picker;
@property(nonatomic) BOOL dark;
@property(nonatomic, copy) RCTDirectEventBlock onDateChange;
@end

@implementation FVDatePicker {
  NSTimer *_clock;
}

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _picker = [[UIDatePicker alloc] initWithFrame:CGRectZero];
    _picker.datePickerMode = UIDatePickerModeDateAndTime;
    _picker.preferredDatePickerStyle = UIDatePickerStyleCompact;
    _picker.minimumDate = [NSDate dateWithTimeIntervalSince1970:60];
    _picker.maximumDate = NSDate.date;
    [_picker addTarget:self action:@selector(dateChanged:) forControlEvents:UIControlEventValueChanged];
    _picker.translatesAutoresizingMaskIntoConstraints = NO;
    [self addSubview:_picker];
    [NSLayoutConstraint activateConstraints:@[
      [_picker.trailingAnchor constraintEqualToAnchor:self.trailingAnchor],
      [_picker.leadingAnchor constraintGreaterThanOrEqualToAnchor:self.leadingAnchor],
      [_picker.centerYAnchor constraintEqualToAnchor:self.centerYAnchor],
    ]];
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:self selector:@selector(refreshClock:)
        name:UIApplicationDidBecomeActiveNotification object:nil];
    [center addObserver:self selector:@selector(refreshClock:)
        name:UIApplicationDidEnterBackgroundNotification object:nil];
    [center addObserver:self selector:@selector(refreshClock:)
        name:UIApplicationSignificantTimeChangeNotification object:nil];
  }
  return self;
}

// Forward React Native's testID and label without hiding the native date and time controls.
- (UIView *)reactAccessibilityElement
{
  return _picker;
}

- (void)setDark:(BOOL)dark
{
  _dark = dark;
  self.overrideUserInterfaceStyle = dark ? UIUserInterfaceStyleDark : UIUserInterfaceStyleLight;
}

- (void)didMoveToWindow
{
  [super didMoveToWindow];
  [self refreshClock:nil];
}

- (void)refreshClock:(NSNotification *)notification
{
  [_clock invalidate];
  _clock = nil;
  if (!self.window || UIApplication.sharedApplication.applicationState != UIApplicationStateActive) return;
  NSDate *now = NSDate.date;
  _picker.maximumDate = now;
  __weak UIDatePicker *picker = _picker;
  _clock = [NSTimer scheduledTimerWithTimeInterval:60 repeats:YES block:^(NSTimer *timer) {
    picker.maximumDate = NSDate.date;
  }];
  _clock.fireDate = [now dateByAddingTimeInterval:60 - fmod(now.timeIntervalSince1970, 60)];
}

- (void)dateChanged:(UIDatePicker *)picker
{
  if (_onDateChange) {
    _onDateChange(@{@"seconds": @(floor(picker.date.timeIntervalSince1970 / 60) * 60)});
  }
}

- (void)dealloc
{
  [_clock invalidate];
  [NSNotificationCenter.defaultCenter removeObserver:self];
}

@end

@interface FVDatePickerManager : RCTViewManager
@end

@implementation FVDatePickerManager

RCT_EXPORT_MODULE(FVDatePicker)
RCT_REMAP_VIEW_PROPERTY(timestamp, picker.date, NSDate)
RCT_REMAP_VIEW_PROPERTY(region, picker.locale, NSLocale)
RCT_EXPORT_VIEW_PROPERTY(dark, BOOL)
RCT_EXPORT_VIEW_PROPERTY(onDateChange, RCTDirectEventBlock)

+ (BOOL)requiresMainQueueSetup
{
  return YES;
}

- (UIView *)view
{
  return [[FVDatePicker alloc] initWithFrame:CGRectZero];
}

@end
