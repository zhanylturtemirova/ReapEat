#if DEBUG
#import <React/RCTBridgeModule.h>

// DEBUG ONLY. Exposes the Swift class CookingLineVoice (CookingLineVoice.swift) to JavaScript.
@interface RCT_EXTERN_MODULE (CookingLineVoice, NSObject)

RCT_EXTERN_METHOD(speak
                  : (NSString *)text resolver
                  : (RCTPromiseResolveBlock)resolve rejecter
                  : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(stop
                  : (RCTPromiseResolveBlock)resolve rejecter
                  : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(startListening
                  : (RCTPromiseResolveBlock)resolve rejecter
                  : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(stopListening
                  : (RCTPromiseResolveBlock)resolve rejecter
                  : (RCTPromiseRejectBlock)reject)

@end
#endif
