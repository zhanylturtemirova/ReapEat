#import <React/RCTBridgeModule.h>

// Exposes the Swift class ReapEatTextRecognizer (TextRecognizerModule.swift) to JavaScript.
@interface RCT_EXTERN_MODULE (ReapEatTextRecognizer, NSObject)

RCT_EXTERN_METHOD(recognizeText
                  : (NSString *)imageUri options
                  : (NSDictionary *)options resolver
                  : (RCTPromiseResolveBlock)resolve rejecter
                  : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(scanCaptureDirectory
                  : (RCTPromiseResolveBlock)resolve rejecter
                  : (RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(removeScanCapture
                  : (NSString *)uri resolver
                  : (RCTPromiseResolveBlock)resolve rejecter
                  : (RCTPromiseRejectBlock)reject)

@end
