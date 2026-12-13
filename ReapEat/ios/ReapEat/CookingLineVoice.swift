#if DEBUG
import AVFoundation
import Foundation
import React
import Speech

/// DEBUG ONLY (compiled out of Release). System speech for the Cooking Line demo:
/// AVSpeechSynthesizer for reading steps aloud, SFSpeechRecognizer for press-to-talk.
/// Bridge: classic native module (Swift class + RCT_EXTERN_MODULE in CookingLineVoice.m), reached
/// from JS as NativeModules.CookingLineVoice. Everything runs on the main queue.
/// Nothing is recorded to disk and nothing is sent anywhere by this code. Apple's speech
/// recognition may use Apple's servers when on-device recognition is not available.
@objc(CookingLineVoice)
class CookingLineVoice: NSObject, AVSpeechSynthesizerDelegate {

  @objc static func requiresMainQueueSetup() -> Bool { true }

  // MARK: Speaking

  private let synthesizer = AVSpeechSynthesizer()
  private var pending: [ObjectIdentifier: RCTPromiseResolveBlock] = [:]

  override init() {
    super.init()
    synthesizer.delegate = self
  }

  /// Resolves "finished" or "cancelled" when the utterance ends.
  @objc(speak:resolver:rejecter:)
  func speak(
    _ text: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      if self.synthesizer.isSpeaking {
        self.synthesizer.stopSpeaking(at: .immediate)
      }
      let session = AVAudioSession.sharedInstance()
      try? session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
      try? session.setActive(true)
      let utterance = AVSpeechUtterance(string: text)
      utterance.voice = AVSpeechSynthesisVoice(language: "en-US")
      self.pending[ObjectIdentifier(utterance)] = resolve
      self.synthesizer.speak(utterance)
    }
  }

  @objc(stop:rejecter:)
  func stop(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      if self.synthesizer.isSpeaking {
        self.synthesizer.stopSpeaking(at: .immediate)
      }
      resolve(nil)
    }
  }

  func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance
  ) {
    pending.removeValue(forKey: ObjectIdentifier(utterance))?("finished")
  }

  func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance
  ) {
    pending.removeValue(forKey: ObjectIdentifier(utterance))?("cancelled")
  }

  // MARK: Listening

  private let audioEngine = AVAudioEngine()
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var task: SFSpeechRecognitionTask?
  private var latest = ""
  private var listening = false
  private var stopResolver: RCTPromiseResolveBlock?
  private var finishTimer: DispatchWorkItem?

  /// Resolves "started", "denied" or "unavailable". Asks for the speech and microphone
  /// permissions the first time.
  @objc(startListening:rejecter:)
  func startListening(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    SFSpeechRecognizer.requestAuthorization { status in
      guard status == .authorized else {
        DispatchQueue.main.async { resolve("denied") }
        return
      }
      AVAudioApplication.requestRecordPermission { granted in
        DispatchQueue.main.async {
          guard granted else {
            resolve("denied")
            return
          }
          resolve(self.beginListening())
        }
      }
    }
  }

  private func beginListening() -> String {
    if listening { return "started" }
    guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
      recognizer.isAvailable
    else { return "unavailable" }

    if synthesizer.isSpeaking { synthesizer.stopSpeaking(at: .immediate) }
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(
        .playAndRecord, mode: .measurement, options: [.duckOthers, .defaultToSpeaker])
      try session.setActive(true, options: .notifyOthersOnDeactivation)
    } catch {
      return "unavailable"
    }

    let req = SFSpeechAudioBufferRecognitionRequest()
    req.shouldReportPartialResults = true
    let input = audioEngine.inputNode
    let format = input.outputFormat(forBus: 0)
    guard format.sampleRate > 0 else { return "unavailable" }
    input.removeTap(onBus: 0)
    input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
      req.append(buffer)
    }
    audioEngine.prepare()
    do {
      try audioEngine.start()
    } catch {
      input.removeTap(onBus: 0)
      return "unavailable"
    }

    latest = ""
    request = req
    listening = true
    task = recognizer.recognitionTask(with: req) { [weak self] result, error in
      DispatchQueue.main.async {
        guard let self = self else { return }
        if let result = result {
          self.latest = result.bestTranscription.formattedString
          if result.isFinal { self.finishListening() }
        }
        if error != nil { self.finishListening() }
      }
    }
    return "started"
  }

  /// Stops the microphone and resolves with the final transcript ("" when nothing was heard).
  @objc(stopListening:rejecter:)
  func stopListening(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      guard self.listening else {
        resolve("")
        return
      }
      self.stopResolver = resolve
      self.audioEngine.stop()
      self.audioEngine.inputNode.removeTap(onBus: 0)
      self.request?.endAudio()
      // The recognizer normally delivers a final result quickly. Do not wait forever.
      let timer = DispatchWorkItem { [weak self] in self?.finishListening() }
      self.finishTimer = timer
      DispatchQueue.main.asyncAfter(deadline: .now() + 2.0, execute: timer)
    }
  }

  private func finishListening() {
    finishTimer?.cancel()
    finishTimer = nil
    let wasListening = listening
    listening = false
    if audioEngine.isRunning {
      audioEngine.stop()
      audioEngine.inputNode.removeTap(onBus: 0)
    }
    task?.cancel()
    task = nil
    request = nil
    if wasListening {
      let session = AVAudioSession.sharedInstance()
      try? session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
    }
    let resolver = stopResolver
    stopResolver = nil
    resolver?(latest)
  }
}
#endif
