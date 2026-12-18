// ============================================================================
// CẤU HÌNH CHẤM ĐIỂM AI — SPEAKING PART 03 (B1 LEVEL) — TRỢ LÝ MISS NGUYỆT
// Dùng chung hạ tầng Supabase Edge Function `swift-worker` & Trang duyệt bài GV
// Dải test_id riêng cho Part 03 B1: 201..249 (không trùng Mock 1..199, Part 1 301..899 hay Part 2 901..999)
// ============================================================================
window.VSTEP_SPEAKING_GRADER_CONFIG = {
  url: "https://fgovkepicbypvjvpcvvh.supabase.co",
  anonKey: "sb_publishable_J7qL3xx5El3vdZSANHz2tw_8olX8ejq",
  edgeFunctionName: "swift-worker",
  targetLevel: "B1",
  siteLabel: "Speaking Part 03 (B1)",
  testIdMin: 201,
  testIdMax: 249,
  part3QuotaRangeMin: 201,
  part3QuotaRangeMax: 299,
  dailyLimit: 2,
  releaseDelayHours: 4,
  teacherPageUrl: "https://englishwithmsnguyet-dev.github.io/vstepspeakingmocktests/teacher-grading.html"
};
