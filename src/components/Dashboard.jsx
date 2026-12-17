import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Brain,
  Sparkles,
  BookOpen,
  BarChart2,
  Clock,
  Award,
  Flame,
  ChevronRight,
  Layers,
  TrendingUp,
  Zap,
} from "lucide-react";
import * as d3 from "d3";
import { useEffect, useRef } from "react";
import "./Dashboard.scss";

const getCdaLevel = (score = 1) => {
  if (score < 2.0) return 1;
  if (score < 3.0) return 2;
  if (score < 3.5) return 3;
  if (score < 4.5) return 4;
  return 5;
};

// ─── Mini Ring Chart ──────────────────────────────────────────────────────────
const MiniRing = ({ pct, color, className }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    const W = 56, R = 24, inner = 16;
    d3.select(ref.current).selectAll("*").remove();
    const svg = d3.select(ref.current)
      .attr("viewBox", `0 0 ${W} ${W}`)
      .attr("width", W).attr("height", W);
    const g = svg.append("g").attr("transform", `translate(${W / 2},${W / 2})`);
    const arc = d3.arc().innerRadius(inner).outerRadius(R).cornerRadius(3);
    const pie = d3.pie().value(d => d).sort(null).padAngle(0.06);
    const data = pie([pct, 100 - pct]);
    g.selectAll("path").data(data).enter().append("path")
      .attr("fill", (_, i) => i === 0 ? color : "rgba(196, 196, 196, 0.25)")
      .attr("d", arc);
    g.append("text")
      .attr("text-anchor", "middle").attr("dy", "0.35em")
      .attr("font-size", "9px").attr("font-weight", "600")
      .attr("fill", "#363636")
      .text(`${pct}%`);
  }, [pct, color]);
  return <svg ref={ref} className={className} />;
};

// ─── Sparkline ────────────────────────────────────────────────────────────────
const Sparkline = ({ values, color, className }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || !values.length) return;
    const W = 80, H = 32;
    d3.select(ref.current).selectAll("*").remove();
    const svg = d3.select(ref.current).attr("viewBox", `0 0 ${W} ${H}`)
      .attr("width", W).attr("height", H);
    const x = d3.scaleLinear().domain([0, values.length - 1]).range([0, W]);
    const y = d3.scaleLinear().domain([0, d3.max(values) || 1]).range([H - 2, 2]);
    const line = d3.line().x((_, i) => x(i)).y(d => y(d)).curve(d3.curveCatmullRom);
    svg.append("path").datum(values).attr("d", line)
      .attr("fill", "none").attr("stroke", color)
      .attr("stroke-width", 2).attr("stroke-linecap", "round");
  }, [values, color]);
  return <svg ref={ref} className={className} />;
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
const Dashboard = ({
  cards = [],
  dueCards = [],
  getCourseNames = () => [],
  getLastStudiedCard = () => null,
  userId,
}) => {
  const navigate = useNavigate();
  const courseNames = getCourseNames();

  const stats = useMemo(() => {
    const total = cards.length;
    const mastered = cards.filter(c => c.mastery_status === "mastered").length;
    const learning = cards.filter(c => c.mastery_status === "learning").length;
    const newCards = cards.filter(c => c.mastery_status === "new").length;
    const masteryPct = total ? Math.round((mastered / total) * 100) : 0;
    return { total, mastered, learning, newCards, masteryPct, due: dueCards.length };
  }, [cards, dueCards]);

  const courseData = useMemo(() => {
    return courseNames.map(name => {
      const courseCards = cards.filter(c => c.course_name === name);
      const mastered = courseCards.filter(c => c.mastery_status === "mastered").length;
      const due = dueCards.filter(c => c.course_name === name).length;
      const pct = courseCards.length ? Math.round((mastered / courseCards.length) * 100) : 0;
      const avgCDA = courseCards.length
        ? (courseCards.reduce((s, c) => s + (c.cda_score || 0), 0) / courseCards.length).toFixed(1)
        : 0;
      const hasStudied = courseCards.some(c => c.last_reviewed);
      return { name, total: courseCards.length, mastered, due, pct, avgCDA, hasStudied };
    });
  }, [cards, dueCards, courseNames]);

  const lastCard = getLastStudiedCard();

  // Fake sparkline data from card ease factors grouped loosely
  const sparkData = useMemo(() => {
    if (cards.length < 2) return [0, 0, 0, 0, 0];
    return cards.slice(-8).map(c => Math.round((c.ease_factor || 2) * 10));
  }, [cards]);

  const cdaBuckets = useMemo(() => {
    return [1, 2, 3, 4, 5].map(level => ({
      level,
      count: cards.filter((c) => getCdaLevel(c.cda_score) === level).length,
    }));
  }, [cards]);

  const CDA_COLORS = { 1: "#4caf82", 2: "#7ec87e", 3: "#e8c23a", 4: "#e8943a", 5: "#e05c5c" };
  const CDA_LABELS = { 1: "Very Easy", 2: "Easy", 3: "Moderate", 4: "Hard", 5: "Very Hard" };

  return (
    <div className="dashboard">

      {/* ── Top greeting bar ── */}
      <div className="dashboard__topbar">
        <div className="dashboard__greeting">
          <h1>Welcome! <span className="dashboard__wave">👋</span></h1>
          <p>You have <strong>{stats.due}</strong> card{stats.due !== 1 ? "s" : ""} due for review today</p>
        </div>
        <div className="dashboard__topbar-actions">
          {stats.due > 0 && (
            <button className="btn btn--primary dashboard__study-btn" onClick={() => navigate("/study")}>
              <Brain size={15} />
              Study Now · {stats.due} Due
            </button>
          )}
          <button className="btn btn--secondary" onClick={() => navigate("/generate")}>
            <Sparkles size={15} />
            Generate Cards
          </button>
        </div>
      </div>

      {/* ── Hero banner ── */}
      <div className="dashboard__hero">
        <div className="dashboard__hero-text">
          <span className="dashboard__hero-tag">
            <Zap size={12} /> AI-Powered Learning
          </span>
          <h2>Master any subject with spaced repetition</h2>
          <p>
            Your cards are scored by Conceptual Difficulty Analysis and scheduling algorithm so you study smarter, not harder.
          </p>
          <button className="btn btn--white" onClick={() => navigate("/generate")}>
            <Sparkles size={14} />
            Generate New Cards
          </button>
        </div>
        <div className="dashboard__hero-decoration">
          <div className="dashboard__hero-ring dashboard__hero-ring--1" />
          <div className="dashboard__hero-ring dashboard__hero-ring--2" />
          <div className="dashboard__hero-ring dashboard__hero-ring--3" />
        </div>
      </div>

      {/* ── Stat strip ── */}
      <div className="dashboard__stat-strip">
        <div className="dashboard__stat-card card">
          <div className="dashboard__stat-icon" style={{ background: "rgba(92,159,232,0.15)", color: "#5c9fe8" }}>
            <Layers size={18} />
          </div>
          <div className='dashboard__stat-content'>
            <div className="dashboard__stat-val">{stats.total}</div>
            <div className="dashboard__stat-label">Total Cards</div>
          </div>
          <Sparkline className="dashboard__stat-visual" values={sparkData} color="#5c9fe8" />
        </div>
        <div className="dashboard__stat-card card">
          <div className="dashboard__stat-icon" style={{ background: "rgba(76,175,130,0.15)", color: "#4caf82" }}>
            <Award size={18} />
          </div>
          <div className='dashboard__stat-content'>
            <div className="dashboard__stat-val">{stats.mastered}</div>
            <div className="dashboard__stat-label">Mastered</div>
          </div>
          <MiniRing className="dashboard__stat-visual" pct={stats.total ? Math.round((stats.mastered / stats.total) * 100) : 0} color="#4caf82" />
        </div>
        <div className="dashboard__stat-card card">
          <div className="dashboard__stat-icon" style={{ background: "rgba(232,160,69,0.15)", color: "#e8a045" }}>
            <Brain size={18} />
          </div>
          <div className='dashboard__stat-content'>
            <div className="dashboard__stat-val">{stats.learning}</div>
            <div className="dashboard__stat-label">Learning</div>
          </div>
          <MiniRing className="dashboard__stat-visual" pct={stats.total ? Math.round((stats.learning / stats.total) * 100) : 0} color="#e8a045" />
        </div>
        <div className="dashboard__stat-card card">
          <div className="dashboard__stat-icon" style={{ background: "rgba(224,92,92,0.15)", color: "#e05c5c" }}>
            <Clock size={18} />
          </div>
          <div className='dashboard__stat-content'>
            <div className="dashboard__stat-val">{stats.due}</div>
            <div className="dashboard__stat-label">Due Today</div>
          </div>
          <MiniRing className="visuals" pct={stats.total ? Math.round((stats.due / stats.total) * 100) : 0} color="#e05c5c" />
        </div>
      </div>

      {/* ── Main grid ── */}
      <div className="dashboard__main-grid">

        {/* ── Left: Your Courses ── */}
        <div className="dashboard__section card">
          <div className="dashboard__section-header">
            <h3>
              <BookOpen size={16} />
              Your Courses
            </h3>
            <button className="dashboard__view-all" onClick={() => navigate("/courses")}>
              View All <ChevronRight size={13} />
            </button>
          </div>

          {courseData.length === 0 ? (
            <div className="dashboard__empty">
              <Sparkles size={28} strokeWidth={1.2} />
              <p>No courses yet</p>
              <span>Generate your first set of cards to get started</span>
              <button className="btn btn--primary btn--small" onClick={() => navigate("/generate")}>
                Generate Cards
              </button>
            </div>
          ) : (
            <div className="dashboard__course-list">
              {courseData.slice(0, 4).map(course => (
                <div
                  className="dashboard__course-card"
                  key={course.name}
                  onClick={() => navigate("/courses")}
                >
                  <div className="dashboard__course-icon">
                    <BookOpen size={18} strokeWidth={1.5} />
                  </div>
                  <div className="dashboard__course-info">
                    <div className="dashboard__course-name">{course.name}</div>
                    <div className="dashboard__course-meta">
                      {course.total} cards · CDA avg {course.avgCDA}
                    </div>
                    <div className="dashboard__course-bar-wrap">
                      <div
                        className="dashboard__course-bar-fill"
                        style={{ width: `${course.pct}%` }}
                      />
                    </div>
                    <div className="dashboard__course-footer">
                      <span>{course.pct}% mastered</span>
                      {course.due > 0 && (
                        <span className="badge badge--overdue">{course.due} due</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={16} className="dashboard__course-arrow" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Right: Last studied + CDA breakdown ── */}
        <div className="dashboard__side">

          {/* Last studied card */}
          {lastCard && (
            <div className="dashboard__section card">
              <div className="dashboard__section-header">
                <h3><Clock size={16} /> Last Studied</h3>
                <button className="dashboard__view-all" onClick={() => navigate("/study")}>
                  Continue <ChevronRight size={13} />
                </button>
              </div>
              <div className="dashboard__last-card">
                <div className="dashboard__last-card-top">
                  <span className="dashboard__last-course">{lastCard.course_name}</span>
                  <span className={`badge badge--${lastCard.mastery_status}`}>
                    {lastCard.mastery_status}
                  </span>
                </div>
                <p className="dashboard__last-front">{lastCard.front}</p>
                <div className="dashboard__last-meta">
                </div>
              </div>
            </div>
          )}

          {/* CDA difficulty breakdown */}
          <div className="dashboard__section card">
            <div className="dashboard__section-header">
              <h3><TrendingUp size={16} /> Difficulty Breakdown</h3>
            </div>
            <div className="dashboard__cda-list">
              {cdaBuckets.map(({ level, count }) => (
                <div className="dashboard__cda-row" key={level}>
                  <div className="dashboard__cda-dot" style={{ background: CDA_COLORS[level] }} />
                  <span className="dashboard__cda-label">{CDA_LABELS[level]}</span>
                  <div className="dashboard__cda-bar-wrap">
                    <div
                      className="dashboard__cda-bar-fill"
                      style={{
                        width: cards.length ? `${(count / cards.length) * 100}%` : "0%",
                        background: CDA_COLORS[level],
                      }}
                    />
                  </div>
                  <span className="dashboard__cda-count">{count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick actions */}
          <div className="dashboard__section card">
            <div className="dashboard__section-header">
              <h3><Flame size={16} /> Quick Actions</h3>
            </div>
            <div className="dashboard__actions-list">
              <button className="dashboard__action-item" onClick={() => navigate("/study")}>
                <div className="dashboard__action-icon" style={{ background: "rgba(92,159,232,0.15)", color: "#5c9fe8" }}>
                  <Brain size={16} />
                </div>
                <div>
                  <div className="dashboard__action-title">Study Session</div>
                  <div className="dashboard__action-sub">{stats.due} cards due</div>
                </div>
                <ChevronRight size={14} />
              </button>
              <button className="dashboard__action-item" onClick={() => navigate("/generate")}>
                <div className="dashboard__action-icon" style={{ background: "rgba(76,175,130,0.15)", color: "#4caf82" }}>
                  <Sparkles size={16} />
                </div>
                <div>
                  <div className="dashboard__action-title">Generate Cards</div>
                  <div className="dashboard__action-sub">Paste your notes</div>
                </div>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Dashboard;
