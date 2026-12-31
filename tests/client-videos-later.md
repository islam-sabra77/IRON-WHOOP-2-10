# Client videos, for later

Sabra decided on December 31, 2026: client videos come later, and only for paid users. The code stays, switched off three ways:

- the server has no storage for them (`netlify/lib/coach-video.mjs`),
- "Who can send" on the reports page starts at "Nobody, for now",
- the iPhone app has `NAPP.videos: false` (`js/00-native.js`).

To bring them back: put the words below back (new date on the pages), set up storage, build an iPhone version with the two iOS texts and
`NAPP.videos: true`, and choose on the reports page whether the coach or the client has to be on Paid. App versions without the
microphone text never show videos, because iOS closes an app that records without it.

## privacy.html

```
<p>Videos are optional. When videos are switched on, you can send your coach short clips of your movements. Your phone makes the clip smaller, removes the sound and the location, and encrypts it with the same key before sending it, so neither IRON nor the storage company it uses can watch it. A small still picture of the clip and your note travel with your updates, encrypted the same way. You must be 18 or older and the only person in the video. A copy waits on your phone only until the clip is sent. Clips are deleted after 30 days, or sooner when you or your coach delete them or end the link. Your coach could still record their own screen, so send videos only to someone you trust. Either of you can report a video: IRON then receives the words you type and a short reference, never the video, and the video is deleted for both of you.</p>
```

## privacy-ar.html

```
<p>الفيديو اختياري. عند تفعيل هذه الميزة يمكنك إرسال مقاطع قصيرة لحركاتك إلى مدربك. يصغّر هاتفك المقطع ويزيل الصوت والموقع ويشفّره بالمفتاح نفسه قبل إرساله، فلا يستطيع IRON ولا شركة التخزين التي يستخدمها مشاهدته. تنتقل صورة ثابتة صغيرة من المقطع وملاحظتك مع تحديثاتك، مشفّرة بالطريقة نفسها. يجب أن يكون عمرك 18 عامًا أو أكثر وألا يظهر في الفيديو غيرك. تبقى نسخة على هاتفك حتى يُرسل المقطع فقط. تُحذف المقاطع بعد 30 يومًا، أو قبل ذلك عندما تحذفها أنت أو مدربك أو تنهيان الرابط. قد يتمكن مدربك من تسجيل شاشته، فأرسل الفيديو فقط لمن تثق به. يمكن لأي منكما الإبلاغ عن فيديو: يتلقى IRON حينها ما تكتبه ورمزًا مرجعيًا قصيرًا، ولا يتلقى الفيديو أبدًا، ويُحذف الفيديو لكما معًا.</p>
```

## terms.html

```
<h2>Coaches, clients and videos</h2>
```
```
, and never copy, post or pass on their videos.
```
```
<p>Send only videos of yourself, only if you are 18 or older, and only of your training. Nudity, sexual content, violence, harassment and videos of other people are not allowed. You can report a video inside the app, and block someone by ending the link. We look into every report and may switch off coaching for anyone who breaks these rules.</p>
```

## terms-ar.html

```
<h2>المدربون والعملاء والفيديو</h2>
```
```
، ولا تنسخ فيديوهاتهم أو تنشرها أو تمررها لأحد.
```
```
<p>أرسل فيديوهات لنفسك فقط، وإذا كان عمرك 18 عامًا أو أكثر فقط، ولتمرينك فقط. يُمنع العُري والمحتوى الجنسي والعنف والتحرش وفيديوهات الآخرين. يمكنك الإبلاغ عن فيديو من داخل التطبيق، وحظر أي شخص بإنهاء الرابط. ننظر في كل بلاغ، وقد نوقف التدريب لمن يخالف هذه القواعد.</p>
```

## Info.plist

```
IRON uses the camera when you take a photo of a meal or an InBody sheet, scan a food barcode, or record a movement for your coach.
```
```
<key>NSMicrophoneUsageDescription</key>
	<string>The camera asks for the microphone when you record a movement for your coach. IRON removes the sound before sending.</string>
```

## en.lproj

```
"NSCameraUsageDescription" = "IRON uses the camera when you take a photo of a meal or an InBody sheet, scan a food barcode, or record a movement for your coach.";
```
```
"NSMicrophoneUsageDescription" = "The camera asks for the microphone when you record a movement for your coach. IRON removes the sound before sending.";
```

## ar.lproj

```
"NSCameraUsageDescription" = "يستخدم IRON الكاميرا عند تصوير وجبة أو ورقة InBody، أو عند مسح باركود أحد الأطعمة، أو عند تسجيل حركة لمدربك.";
```
```
"NSMicrophoneUsageDescription" = "تطلب الكاميرا الميكروفون عند تسجيل حركة لمدربك. يزيل IRON الصوت قبل الإرسال.";
```
