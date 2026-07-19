import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLang } from "../context/LangContext";
import { t, type Lang } from "../i18n";
import {
  type Answer,
  type Attempt,
  type Choice,
  type Question,
  CHAPTER_NAMES,
  createAttempt,
  loadAttempt,
  loadQuestions,
  saveAttempt,
} from "../engine";

export function ResultsPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const { lang, toggle: toggleLang } = useLang();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [retaking, setRetaking] = useState(false);

  useEffect(() => {
    if (!attemptId) return;
    const a = loadAttempt(attemptId);
    if (!a) { setNotFound(true); return; }
    setAttempt(a);
  }, [attemptId]);

  if (notFound) {
    return (
      <div className="max-w-[560px] mx-auto px-4 pt-24 text-center flex flex-col items-center gap-4">
        <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">{t("attemptNotFound", lang)}</p>
        <button
          onClick={() => navigate("/")}
          className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors"
        >
          {t("backToStart", lang)}
        </button>
      </div>
    );
  }

  if (!attempt) return <div className="text-center py-24 text-gray-400">Loading results…</div>;

  const answered = Object.values(attempt.answers);
  const totalScore = answered.reduce((s, a) => s + a.score, 0);
  const maxTotal = attempt.questions.length;
  const percentage = maxTotal > 0 ? Math.round((totalScore / maxTotal) * 100 * 10) / 10 : 0;
  const passed = percentage >= 60;

  // Chapter breakdown
  const chapterMap: Record<string, { name: string; score: number; count: number }> = {};
  for (const q of attempt.questions) {
    const name = CHAPTER_NAMES[q.chapter_lg] ?? q.chapter_lg;
    if (!chapterMap[q.chapter_lg]) chapterMap[q.chapter_lg] = { name, score: 0, count: 0 };
    chapterMap[q.chapter_lg].count++;
    chapterMap[q.chapter_lg].score += (attempt.answers[q.id]?.score ?? 0);
  }

  const avgTime = answered.reduce((s, a) => s + a.time_spent_s, 0) / (answered.length || 1);

  async function handleRetake() {
    setRetaking(true);
    const allQs = await loadQuestions();
    const ids = new Set(attempt!.questions.map((q) => q.id));
    const pool = allQs.filter((q) => ids.has(q.id));
    const ordered = attempt!.questions
      .map((q) => pool.find((r) => r.id === q.id)!)
      .filter(Boolean);
    const newAttempt = createAttempt(ordered, attempt!.mode as "exam" | "study", {
      doShuffle: false,
      username: attempt!.username,
    });
    saveAttempt(newAttempt);
    navigate(`/exam/${newAttempt.id}`, {
      state: { total: newAttempt.questions.length, mode: newAttempt.mode },
    });
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-16">
      {/* Score banner */}
      <div
        className="relative py-14 text-center text-white overflow-hidden"
        style={{
          background: passed
            ? "linear-gradient(135deg, #065F46 0%, #059669 60%, #10B981 100%)"
            : "linear-gradient(135deg, #7F1D1D 0%, #DC2626 60%, #EF4444 100%)",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at 30% 60%, rgba(255,255,255,0.12) 0%, transparent 60%)" }}
        />
        <button
          onClick={toggleLang}
          className="absolute top-4 right-4 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-white/20 transition-colors"
          style={{ background: "rgba(255,255,255,0.15)" }}
        >
          {t("switchLang", lang)}
        </button>
        <ScoreRing percentage={percentage} passed={passed} lang={lang} />
        <p className="text-sm mt-1 opacity-80">
          {totalScore.toFixed(1)} / {maxTotal} points · {attempt.questions.length} questions
        </p>
        <p className="text-xs mt-1 opacity-60">{t("thresholdNote", lang)}</p>
        {attempt.username && <p className="text-sm mt-2 opacity-70">{attempt.username}</p>}
      </div>

      <div className="max-w-3xl mx-auto px-4 mt-8 space-y-8">
        {/* Chapter breakdown */}
        <section className="bg-white rounded-2xl p-6" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 12px rgba(0,0,0,0.04)" }}>
          <h2 className="text-sm font-bold text-slate-800 mb-5">{t("chapterBreakdown", lang)}</h2>
          <div className="space-y-3">
            {Object.entries(chapterMap).map(([code, { name, score, count }]) => {
              const pct = count > 0 ? Math.round((score / count) * 100) : 0;
              return (
                <div key={code}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700">{name}</span>
                    <span className="font-medium text-gray-900">{pct}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${pct >= 60 ? "bg-green-500" : "bg-red-400"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Question review */}
        <section className="bg-white rounded-2xl p-6" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 12px rgba(0,0,0,0.04)" }}>
          <h2 className="text-sm font-bold text-slate-800 mb-5">{t("qReview", lang)}</h2>
          <div className="space-y-2">
            {attempt.questions.map((q, i) => {
              const ans = attempt.answers[q.id];
              const score = ans?.score ?? 0;
              const maxScore = ans?.max_score ?? 1;
              const isExpanded = expanded === q.id;
              const timeFlag = ans && ans.time_spent_s > avgTime * 1.5 && avgTime > 30;
              const qText = lang === "en" && q.text_en ? q.text_en : q.text;

              return (
                <div key={q.id} className="border border-gray-200 rounded-xl overflow-hidden">
                  <button
                    onClick={() => setExpanded(isExpanded ? null : q.id)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                        score >= maxScore
                          ? "bg-green-100 text-green-700"
                          : score > 0
                          ? "bg-amber-100 text-amber-700"
                          : "bg-red-100 text-red-600"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="flex-1 text-sm text-gray-800 truncate">{qText}</span>
                    <span className="text-xs text-gray-400 flex-shrink-0">
                      {score.toFixed(2)}/{maxScore.toFixed(2)}
                      {timeFlag && <span className="ml-2 text-amber-500" title="Took longer than average">⏱</span>}
                    </span>
                  </button>
                  {isExpanded && <QuestionDetail question={q} answer={ans} lang={lang} />}
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={handleRetake}
            disabled={retaking}
            className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            style={{ boxShadow: "0 4px 14px rgba(79,70,229,0.3)" }}
          >
            {retaking ? t("starting", lang) : t("retakeSame", lang)}
          </button>
          <button
            onClick={() => navigate("/")}
            className="px-8 py-3 border-2 border-indigo-500 text-indigo-600 rounded-xl font-bold hover:bg-indigo-50 transition-colors"
          >
            {t("newSession", lang)}
          </button>
        </div>
      </div>
    </div>
  );
}

function ScoreRing({ percentage, passed, lang }: { percentage: number; passed: boolean; lang: Lang }) {
  const r = 52, cx = 68, cy = 68;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - percentage / 100);
  return (
    <svg width="136" height="136" viewBox="0 0 136 136" className="mx-auto mb-2">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="10" />
      <circle
        cx={cx} cy={cy} r={r} fill="none"
        stroke="white" strokeWidth="10"
        strokeDasharray={circ.toFixed(2)}
        strokeDashoffset={offset.toFixed(2)}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`}
      />
      <text x={cx} y={cy - 6} textAnchor="middle" dominantBaseline="middle"
        fontSize="26" fontWeight="700" fill="white"
        fontFamily="-apple-system, BlinkMacSystemFont, system-ui, sans-serif">
        {percentage}%
      </text>
      <text x={cx} y={cy + 16} textAnchor="middle"
        fontSize="10" fill="rgba(255,255,255,0.82)" letterSpacing="1.5"
        fontFamily="-apple-system, BlinkMacSystemFont, system-ui, sans-serif">
        {passed ? t("passedLabel", lang) : t("failedLabel", lang)}
      </text>
    </svg>
  );
}

function QuestionDetail({
  question,
  answer,
  lang,
}: {
  question: Question;
  answer: Answer | undefined;
  lang: Lang;
}) {
  const qText = lang === "en" && question.text_en ? question.text_en : question.text;
  const selected = answer?.selected;

  return (
    <div className="px-4 pb-4 bg-gray-50 border-t border-gray-200">
      <p className="text-sm text-gray-700 py-3">{qText}</p>
      {answer?.is_overselected && (
        <p className="text-xs text-red-600 mb-2">
          {t("overSelected", lang)}
        </p>
      )}
      <div className="space-y-2">
        {question.choices.map((c: Choice) => {
          const wasSelected = Array.isArray(selected)
            ? (selected as number[]).includes(c.id)
            : selected && (selected as Record<string, string>)[String(c.id)] !== undefined;

          const label = lang === "en" && c.category_label_en ? c.category_label_en : c.category_label;
          const isCorrectPick = question.type === "pick" && c.is_correct;
          const userCat = selected && (selected as Record<string, string>)[String(c.id)];
          const isCorrectCat = question.type === "category" && wasSelected && userCat === c.category_label;
          const isWrong = wasSelected && !isCorrectPick && !isCorrectCat;
          const choiceText = lang === "en" && c.text_en ? c.text_en : c.text;

          return (
            <div
              key={c.id}
              className={`flex items-start gap-2 p-2 rounded text-xs ${
                isCorrectPick ? "bg-green-100 text-green-800" : isWrong ? "bg-red-100 text-red-700" : "text-gray-600"
              }`}
            >
              <span className="mt-0.5 flex-shrink-0">
                {isCorrectPick ? "✓" : isWrong ? "✗" : "○"}
              </span>
              <span>{choiceText}</span>
              {question.type === "category" && label && (
                <span className="ml-auto text-gray-400">{label}</span>
              )}
            </div>
          );
        })}
      </div>
      {question.explanation && (
        <p className="mt-3 text-xs text-gray-500 italic border-t border-gray-200 pt-3">
          {question.explanation}
        </p>
      )}
    </div>
  );
}
