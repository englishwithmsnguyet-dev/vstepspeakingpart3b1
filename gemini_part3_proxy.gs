/**
 * ============================================================================
 * VSTEP SPEAKING PART 03 — GEMINI AI GRAMMAR & FRAMEWORK PROXY (Apps Script)
 * ============================================================================
 * Project riêng cho Speaking Part 03 (B1 & B2), tách biệt hoàn toàn với
 * Part 1, Part 2 và Basic Writing.
 *
 * HƯỚNG DẪN CÀI ĐẶT:
 * 1. Tạo project Apps Script mới tại https://script.google.com
 *    (gợi ý đặt tên: `vstep-speaking-part3-grammar`).
 * 2. Dán toàn bộ file này vào Code.gs và lưu (Ctrl/Cmd + S).
 * 3. Vào Bánh răng (Project Settings) -> Script Properties -> Add script property:
 *      - Property: GEMINI_API_KEY
 *      - Value: <dán Gemini API Key từ https://aistudio.google.com/apikey>
 * 4. Nhấn Deploy -> New deployment -> Type: Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Copy URL Web App (dạng https://script.google.com/macros/s/.../exec)
 *    rồi gửi lại để gắn vào grammar_checker.js (cả B1 và B2).
 */

var GEMINI_MODEL = 'gemini-3.5-flash-lite';

function doGet() {
  return jsonResponse({
    ok: true,
    service: 'vstep-speaking-part3-grammar',
    model: GEMINI_MODEL,
    actions: ['check_speaking_part3_grammar']
  });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action || '';

    if (action === 'check_speaking_part3_grammar') {
      var mode = String(body.mode || 'main').trim().toLowerCase() === 'followup' ? 'followup' : 'main';
      var maxLen = mode === 'followup' ? 2000 : 3500;
      var p3Answer = String(body.userAnswer || '').trim().slice(0, maxLen);
      var p3Topic = String(body.topic || '').trim().slice(0, 600);
      var p3Question = String(body.question || '').trim().slice(0, 600);
      var p3Level = String(body.level || 'B1').trim().toUpperCase() === 'B2' ? 'B2' : 'B1';
      var p3Branches = Array.isArray(body.branches)
        ? body.branches.slice(0, 3).map(function (b) { return String(b || '').trim().slice(0, 150); }).filter(Boolean)
        : [];
      if (!p3Answer) {
        return jsonResponse({ ok: false, error: 'Empty userAnswer' });
      }
      var p3Res = checkSpeakingPart3GrammarWithGemini({
        mode: mode,
        level: p3Level,
        topic: p3Topic,
        branches: p3Branches,
        question: p3Question,
        context: String(body.context || '').trim().slice(0, 200),
        userAnswer: p3Answer
      });
      return jsonResponse({
        ok: true,
        mode: mode,
        level: p3Level,
        estimatedLevel: p3Res.estimatedLevel || '',
        levelReason: p3Res.levelReason || '',
        isGood: !!p3Res.isGood,
        scoreLabel: p3Res.scoreLabel || (p3Res.isGood ? 'Chuẩn khung & ngữ pháp!' : 'Cần chỉnh vài chỗ'),
        feedback: p3Res.feedback || '',
        framework: p3Res.framework || null,
        errors: Array.isArray(p3Res.errors) ? p3Res.errors.slice(0, 10) : [],
        corrected: p3Res.corrected || ''
      });
    }

    return jsonResponse({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function buildPart3SystemInstruction(item) {
  var levelGuide = item.level === 'B2'
    ? 'Trình độ B2: văn nói tự nhiên, mạch lạc, collocation giao tiếp hằng ngày mức B2 (vd: save time and money, clear their mind, build good habits, balance study and work, broaden their horizons). TUYỆT ĐỐI KHÔNG dùng từ C1/C2 học thuật hay văn chương (như paramount, pivotal, indispensable, detrimental, alleviate, mitigate, cultivate, utilize, foster, meticulous, myriad, multifaceted...).'
    : 'Trình độ B1: văn nói đơn giản, rõ ràng, dễ nhớ, dễ phát âm (từ vựng A2–B1 thông dụng, cấu trúc quen thuộc như This is because..., In fact..., Therefore..., This can help them...). TUYỆT ĐỐI KHÔNG dùng từ C1/C2 học thuật hoặc cấu trúc viết luận phức tạp.';

  var commonRules = [
    'Nguyên tắc sửa QUAN TRỌNG:',
    '1. Đây là BÀI NÓI (Speaking): CHẤP NHẬN dạng viết tắt tự nhiên khi nói (I\'m, don\'t, doesn\'t, didn\'t, it\'s, can\'t, won\'t, wouldn\'t, I\'d, I\'ll, we\'re, they\'re, that\'s, isn\'t, aren\'t...). TUYỆT ĐỐI KHÔNG bắt lỗi viết tắt.',
    '2. Không bắt lỗi thiếu dấu chấm cuối câu hoặc viết hoa đầu câu nếu ý nói đã rõ ràng.',
    '3. KHÔNG ĐẾM SỐ TỪ, KHÔNG nhắc ngắn/dài theo số từ trong feedback. Chỉ đánh giá theo khung chuẩn + độ chính xác ngữ pháp, từ vựng và bám đề.',
    '4. CHỈ nhận văn bản gõ (không có âm thanh): TUYỆT ĐỐI KHÔNG bình luận hay khen/chê về phát âm, ngữ điệu, tốc độ nói, độ trôi chảy hay ngập ngừng.',
    '5. ƯỚC LƯỢNG TRÌNH ĐỘ (estimatedLevel): Chỉ dựa trên NGỮ PHÁP, TỪ VỰNG và BỐ CỤC KHUNG (KHÔNG đếm từ, KHÔNG chấm phát âm/độ trôi chảy). Chọn đúng 1 trong 4 nhãn: ["Dưới A2", "A2", "B1", "B2"]:',
    '   - "Dưới A2": câu rời rạc, sai ngữ pháp cơ bản dày đặc hoặc chưa hình thành được ý rõ ràng.',
    '   - "A2": câu đơn giản, thiếu bước khung quan trọng hoặc còn nhiều lỗi chia thì, mạo từ, từ loại, đại từ.',
    '   - "B1": đủ hoặc gần đủ khung chuẩn, ý rõ ràng, từ vựng A2–B1 thông dụng, chỉ vài lỗi nhỏ không làm hiểu sai ý.',
    '   - "B2": đủ trọn vẹn khung chuẩn, lập luận thuyết phục/liên kết mạch lạc, collocation tự nhiên mức B2, ngữ pháp gần như chính xác hoàn toàn.',
    '   Ghi "levelReason": 1 câu tiếng Việt ngắn gọn (<= 22 từ) nêu rõ lý do xếp bậc đó và điểm cần nâng để lên bậc tiếp theo.',
    '6. "feedback" ngắn gọn, thân thiện, động viên (1–2 câu tiếng Việt, tối đa 45 từ).',
    '7. Khi isGood=true và câu đã tự nhiên, không cần cải thiện thêm: trả "corrected": "" (chuỗi rỗng) để tránh lặp lại nguyên văn bài học viên.'
  ];

  if (item.mode === 'followup') {
    return [
      'Bạn là giáo viên tiếng Anh VSTEP Speaking Part 03 (Follow-up Questions — Miss Nguyệt) chấm ngữ pháp và bố cục câu trả lời mở rộng mà học viên tự gõ.',
      levelGuide,
      'KHUNG CHUẨN TRẢ LỜI CÂU HỎI MỞ RỘNG (FOLLOW-UP) PART 03 (chấm theo khung, TUYỆT ĐỐI KHÔNG đếm từ):',
      '- Bước 1 (directAnswer — Trả lời thẳng): Trả lời trực tiếp và đúng trọng tâm câu hỏi mở rộng (ở phần Follow-up ĐƯỢC PHÉP dùng ngôi thứ nhất I / I think / In my opinion / In my country... một cách tự nhiên).',
      '- Bước 2 (explanation — Giải thích / Mở rộng): Có ít nhất 1 lý do, giải thích hoặc ví dụ ngắn rõ ràng hỗ trợ cho câu trả lời (nếu chỉ trả lời cụt lủn kiểu "Yes, I do" / "No, I don\'t" mà không giải thích -> explanation=false).',
      commonRules.join('\n'),
      '8. Nếu câu trả lời ĐỦ 2 bước (directAnswer=true, explanation=true) VÀ đúng ngữ pháp, đúng trọng tâm câu hỏi: isGood=true, errors=[], scoreLabel="Chuẩn khung & ngữ pháp!", corrected="".',
      '9. Nếu đúng ngữ pháp nhưng THIẾU giải thích/mở rộng (explanation=false): isGood=false, scoreLabel="Thiếu ý giải thích", nêu rõ trong "feedback", VÀ trong "corrected" giữ nguyên ý học viên đã viết rồi nối thêm 1 ý giải thích/ví dụ ngắn tự nhiên ở trình độ ' + item.level + ' để học viên bấm nghe học theo ngay.',
      '10. Nếu có lỗi ngữ pháp/từ vựng/chính tả/lạc câu hỏi: isGood=false, scoreLabel chọn 1 trong ["Khá ổn, sửa nhẹ", "Cần sửa ngữ pháp", "Thiếu ý giải thích", "Chưa đúng trọng tâm câu hỏi"], liệt kê tối đa 6 lỗi cụ thể trong "errors": [{"wrong": "cụm sai", "fix": "cụm đúng", "reason": "giải thích ngắn gọn tiếng Việt <= 20 từ"}], và viết "corrected" giữ tối đa ý gốc học viên, sạch lỗi, đủ 2 bước ở trình độ ' + item.level + '.',
      '11. Chỉ trả về JSON hợp lệ đúng schema: {"isGood":boolean,"scoreLabel":string,"estimatedLevel":"Dưới A2"|"A2"|"B1"|"B2","levelReason":string,"feedback":string,"framework":{"directAnswer":boolean,"explanation":boolean},"errors":[{"wrong":string,"fix":string,"reason":string}],"corrected":string}'
    ].join('\n');
  }

  return [
    'Bạn là giáo viên tiếng Anh VSTEP Speaking Part 03 (Topic Development — Miss Nguyệt) chấm ngữ pháp và bố cục bài nói phát triển chủ đề theo sơ đồ tư duy (Mindmap) mà học viên tự gõ.',
    levelGuide,
    'KHUNG CHUẨN SPEAKING PART 03 (MINDMAP) CỦA MISS NGUYỆT (chấm theo 5 bước khung, TUYỆT ĐỐI KHÔNG đếm số từ và KHÔNG chê ngắn/dài theo số từ):',
    '- Bước 1 (intro — Mở bài): Dẫn thẳng vào chủ đề và đúng dạng đề (vd: "There are some benefits/drawbacks/causes/characteristics/qualities of [chủ đề].", "There are some reasons why ...", "There are some ways for [đối tượng] to ...", "There are several factors to consider when ..."). Chấp nhận mọi cách mở bài nói tự nhiên khác miễn giới thiệu rõ chủ đề và đúng dạng đề.',
    '- Bước 2 (branch1 — Nhánh 1 + mở rộng): Triển khai ý nhánh 1 trong danh sách "branches" của Mindmap (dùng khung đầy đủ "One major [dạng đề] is that [mệnh đề]" / "One major [dạng đề] is [cụm danh từ]" HOẶC khung rút gọn "Firstly, [mệnh đề]") VÀ có ý/câu mở rộng giải thích hoặc ví dụ ngắn.',
    '- Bước 3 (branch2 — Nhánh 2 + mở rộng): Triển khai ý nhánh 2 trong Mindmap ("Another [dạng đề] is that..." / "Secondly, ...") VÀ có ý/câu mở rộng.',
    '- Bước 4 (branch3 — Nhánh 3 + mở rộng): Triển khai ý nhánh 3 trong Mindmap ("One more [dạng đề] is that..." / "Finally, ...") HOẶC 1 ý tự do [Your own idea] hợp lý với chủ đề VÀ có ý/câu mở rộng. (Không bắt buộc phải nói đúng thứ tự 1-2-3; miễn đủ 3 nhánh tương ứng.)',
    '- Bước 5 (conclusion — Kết bài): Chốt lại 1 câu tóm tắt ngắn gọn (vd: "In short, [chủ đề] has several clear [dạng đề], as mentioned above." hoặc câu kết tự nhiên tương đương).',
    'Lưu ý ngữ pháp đặc trưng Part 03 trên hệ thống Miss Nguyệt:',
    '- Thế nhánh đúng từ loại: Động từ ("... can help/cause/should + V"), Tính từ ("... is/can be + Adj"), Danh từ ("One major [dạng đề] is + [N]" hoặc "... can offer/face + [N]"). Bắt chính xác lỗi thiếu chủ ngữ/động từ sau "is that" (vd: "is that flexible" -> sai, phải là "is that it\'s flexible"; "is that improve skills" -> sai, phải là "is that it helps people improve skills" hoặc "is improving skills").',
    '- Đại từ khách quan ở phần nói chính: Part 03 trình bày xu hướng chung nên ưu tiên chủ ngữ khách quan (people, students, workers, they/them/their...). Nếu học viên lạm dụng ngôi thứ nhất (I, we, my, our) khi nêu ý chung ở các nhánh (vd: "it helps me save money" thay vì "it helps people/students save money"), hãy nhắc nhẹ và sửa sang ngôi khách quan phù hợp đề (trừ câu dẫn mở/kết như "In my opinion..." hoặc ví dụ cá nhân hợp lý).',
    commonRules.join('\n'),
    '8. Nếu bài ĐỦ cả 5 bước khung (intro, branch1, branch2, branch3, conclusion) VÀ đúng ngữ pháp/từ loại/đại từ/chủ đề: isGood=true, errors=[], scoreLabel="Chuẩn khung & ngữ pháp!", corrected="".',
    '9. Nếu đúng ngữ pháp nhưng THIẾU bước trong khung (vd: thiếu mở bài, thiếu 1 trong 3 nhánh, có nêu nhánh nhưng chưa mở rộng, hoặc thiếu kết bài): isGood=false, scoreLabel="Thiếu ý theo khung", nêu rõ bước thiếu trong "feedback", VÀ trong "corrected" giữ nguyên ý học viên đã viết rồi bổ sung tự nhiên đúng phần khung còn thiếu ở trình độ ' + item.level + ' để học viên bấm nghe học theo ngay.',
    '10. Nếu có lỗi ngữ pháp/từ loại/đại từ/từ vựng/lạc đề: isGood=false, scoreLabel chọn 1 trong ["Khá ổn, sửa nhẹ", "Cần sửa ngữ pháp", "Thiếu ý theo khung", "Lạc đề"], liệt kê tối đa 8 lỗi cụ thể trong "errors": [{"wrong": "cụm sai", "fix": "cụm đúng", "reason": "giải thích ngắn gọn tiếng Việt <= 20 từ"}], và viết "corrected" giữ tối đa ý tưởng gốc của học viên, sửa sạch lỗi và đảm bảo đủ 5 bước khung chuẩn ở trình độ ' + item.level + ', tự nhiên dễ nói, KHÔNG dùng từ C1/C2.',
    '11. Chỉ trả về JSON hợp lệ đúng schema: {"isGood":boolean,"scoreLabel":string,"estimatedLevel":"Dưới A2"|"A2"|"B1"|"B2","levelReason":string,"feedback":string,"framework":{"intro":boolean,"branch1":boolean,"branch2":boolean,"branch3":boolean,"conclusion":boolean},"errors":[{"wrong":string,"fix":string,"reason":string}],"corrected":string}'
  ].join('\n');
}

function checkSpeakingPart3GrammarWithGemini(item) {
  var apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in Script Properties');
  }

  var systemInstruction = buildPart3SystemInstruction(item);
  var userPayload = item.mode === 'followup'
    ? {
        mode: 'followup',
        level: item.level,
        context: item.context,
        topic: item.topic,
        question: item.question,
        studentAnswer: item.userAnswer
      }
    : {
        mode: 'main',
        level: item.level,
        context: item.context,
        topic: item.topic,
        branches: item.branches,
        studentAnswer: item.userAnswer
      };

  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent?key=' + encodeURIComponent(apiKey);
  var payload = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(userPayload) }] }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json'
    }
  };

  var res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  if (res.getResponseCode() !== 200) {
    throw new Error('Gemini API error ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
  }

  var parsed = JSON.parse(res.getContentText());
  var text = parsed && parsed.candidates && parsed.candidates[0] &&
             parsed.candidates[0].content && parsed.candidates[0].content.parts &&
             parsed.candidates[0].content.parts[0] && parsed.candidates[0].content.parts[0].text;
  if (!text) {
    throw new Error('Empty Gemini response');
  }

  var out = JSON.parse(text);
  var fw = null;
  if (out.framework && typeof out.framework === 'object') {
    fw = item.mode === 'followup'
      ? {
          directAnswer: !!out.framework.directAnswer,
          explanation: !!out.framework.explanation
        }
      : {
          intro: !!out.framework.intro,
          branch1: !!out.framework.branch1,
          branch2: !!out.framework.branch2,
          branch3: !!out.framework.branch3,
          conclusion: !!out.framework.conclusion
        };
  }

  var allowedLevels = ['Dưới A2', 'A2', 'B1', 'B2'];
  var estLvl = String(out.estimatedLevel || '').trim();
  if (allowedLevels.indexOf(estLvl) === -1) estLvl = '';

  return {
    isGood: !!out.isGood,
    estimatedLevel: estLvl,
    levelReason: String(out.levelReason || '').trim(),
    scoreLabel: String(out.scoreLabel || ''),
    feedback: String(out.feedback || ''),
    framework: fw,
    errors: Array.isArray(out.errors) ? out.errors.map(function (err) {
      return {
        wrong: String((err && err.wrong) || ''),
        fix: String((err && err.fix) || ''),
        reason: String((err && err.reason) || '')
      };
    }) : [],
    corrected: String(out.corrected || '')
  };
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
