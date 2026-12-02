# 0015. Quick add in English and Hindi, with voice, in v1

- Status: accepted (supersedes the "English only in v1" line of ADR 0008)
- Date: 2026-12-02

## Context

The plan had quick add as English text only in v1, with Hindi and Hinglish in v1.2. The design shows "Hindi, English or both. Works offline" with a mic button. The maintainer chose to ship the design's version in v1: many target users will speak "kal subah 7 baje passport" rather than fill a form.

## Decision

- **Parsers:** rule-based, offline, in `packages/core/quick-add/`: English, Hindi (Devanagari) and romanised Hinglish. Each returns the same structured guess (template, title, date, time, amount, person) with a confidence per field. The UI shows "We understood" and every line is editable, so a wrong guess costs one tap.
- **Voice:** Android's on-device `SpeechRecognizer` through an Expo-compatible library (candidate: `expo-speech-recognition`; verify against SDK 58 before installing). Request `hi-IN` and `en-IN`; prefer offline recognition and fall back to network recognition only if the user allows it.
- No audio or text leaves the phone unless the user enables network recognition, and the setting says so.

## Consequences

The biggest v1 scope increase so far: three parsers with test corpora (aim for 200+ real phrasings each) and a native dependency. Offline Hindi recognition depends on the phone having Google's Hindi speech pack; "Works offline" in the design is only true when it does, so the copy must hedge or the app must check and offer the download. Quick add moves from M3 to its own milestone slot (M3b) so it can't delay the alarm and screen work.
