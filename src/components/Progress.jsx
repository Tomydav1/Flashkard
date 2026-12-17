import { useMemo, useEffect, useRef } from "react";
import * as d3 from "d3";
import { BarChart2, Brain, Layers, TrendingUp, Award } from "lucide-react";
import "./Progress.scss";

// ─── Colour helpers (shared with old code) ────────────────────────────────────
const CDA_COLORS = {
  1: "#4caf82",
  2: "#7ec87e",
  3: "#e8c23a",
  4: "#e8943a",
  5: "#e05c5c",
};

const getCdaLevel = (score = 1) => {
  if (score < 2.0) return 1;
  if (score < 3.0) return 2;
  if (score < 3.5) return 3;
  if (score < 4.5) return 4;
  return 5;
};

const masteryColor = (pct) =>
  pct >= 70 ? "#4caf82" : pct >= 40 ? "#e8a045" : "#e05c5c";

// ─── 1. Donut Chart — overall mastery breakdown ───────────────────────────────
const DonutChart = ({ mastered, learning, newCards }) => {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current) return;

    const data = [
      { label: "Mastered", value: mastered, color: "#4caf82" },
      { label: "Learning", value: learning, color: "#e8a045" },
      { label: "New", value: newCards, color: "#5c9fe8" },
    ].filter((d) => d.value > 0);

    const total = mastered + learning + newCards;
    const W = 220;
    const H = 220;
    const R = 80;
    const innerR = 52;

    // Clear previous render
    d3.select(ref.current).selectAll("*").remove();

    const svg = d3
      .select(ref.current)
      .attr("viewBox", `0 0 ${W} ${H}`)
      .attr("width", "100%")
      .attr("height", "100%");

    const g = svg.append("g").attr("transform", `translate(${W / 2},${H / 2})`);

    const pie = d3.pie().value((d) => d.value).sort(null).padAngle(0.03);
    const arc = d3.arc().innerRadius(innerR).outerRadius(R).cornerRadius(4);
    const arcHover = d3.arc().innerRadius(innerR).outerRadius(R + 6).cornerRadius(4);

    const arcs = g
      .selectAll("path")
      .data(pie(data))
      .enter()
      .append("path")
      .attr("d", arc)
      .attr("fill", (d) => d.data.color)
      .attr("opacity", 0.9)
      .style("cursor", "pointer")
      .on("mouseenter", function (_, d) {
        d3.select(this).transition().duration(150).attr("d", arcHover);
        label.text(`${d.data.label}`);
        sublabel.text(`${d.data.value} cards`);
        pctLabel.text(`${Math.round((d.data.value / total) * 100)}%`);
      })
      .on("mouseleave", function () {
        d3.select(this).transition().duration(150).attr("d", arc);
        label.text("Total");
        sublabel.text(`${total} cards`);
        pctLabel.text("");
      });

    // Animate slices in
    arcs
      .transition()
      .duration(700)
      .ease(d3.easeCubicOut)
      .attrTween("d", function (d) {
        const i = d3.interpolate({ startAngle: 0, endAngle: 0 }, d);
        return (t) => arc(i(t));
      });

    // Centre labels
    const label = g
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "-0.6em")
      .attr("font-size", "12px")
      .attr("fill", "var(--text-secondary, #888)")
      .text("Total");

    const sublabel = g
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "0.9em")
      .attr("font-size", "18px")
      .attr("font-weight", "600")
      .attr("fill", "var(--text-primary, #fff)")
      .text(`${total} cards`);

    const pctLabel = g
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "2.4em")
      .attr("font-size", "12px")
      .attr("fill", "var(--text-secondary, #888)")
      .text("");
  }, [mastered, learning, newCards]);

  return (
    <div className="d3-donut-wrap">
      <svg ref={ref} />
      <div className="d3-donut-legend">
        {[
          { label: "Mastered", color: "#4caf82", val: mastered },
          { label: "Learning", color: "#e8a045", val: learning },
          { label: "New", color: "#5c9fe8", val: newCards },
        ].map(({ label, color, val }) => (
          <div key={label} className="d3-legend-item">
            <span className="d3-legend-dot" style={{ background: color }} />
            <span className="d3-legend-label">{label}</span>
            <span className="d3-legend-val">{val}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── 2. Horizontal Bar Chart — mastery % by course ────────────────────────────
const CourseMasteryChart = ({ courseStats }) => {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current || !courseStats.length) return;

    const margin = { top: 8, right: 48, bottom: 8, left: 120 };
    const rowH = 36;
    const H = courseStats.length * rowH + margin.top + margin.bottom;
    const W = ref.current.parentElement?.clientWidth || 400;
    const innerW = W - margin.left - margin.right;

    d3.select(ref.current).selectAll("*").remove();

    const svg = d3
      .select(ref.current)
      .attr("width", W)
      .attr("height", H);

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
    const y = d3
      .scaleBand()
      .domain(courseStats.map((d) => d.name))
      .range([0, H - margin.top - margin.bottom])
      .padding(0.3);

    // Track lines
    g.selectAll(".track")
      .data(courseStats)
      .enter()
      .append("rect")
      .attr("class", "track")
      .attr("x", 0)
      .attr("y", (d) => y(d.name))
      .attr("width", innerW)
      .attr("height", y.bandwidth())
      .attr("rx", 4)
      .attr("fill", "var(--surface-2, rgba(255,255,255,0.06))");

    // Filled bars
    g.selectAll(".bar")
      .data(courseStats)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", 0)
      .attr("y", (d) => y(d.name))
      .attr("height", y.bandwidth())
      .attr("rx", 4)
      .attr("fill", (d) => masteryColor(d.mastery))
      .attr("opacity", 0.85)
      .attr("width", 0)
      .transition()
      .duration(700)
      .ease(d3.easeCubicOut)
      .attr("width", (d) => x(d.mastery));

    // Course name labels
    g.selectAll(".label-name")
      .data(courseStats)
      .enter()
      .append("text")
      .attr("class", "label-name")
      .attr("x", -8)
      .attr("y", (d) => y(d.name) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .attr("font-size", "12px")
      .attr("fill", "var(--text-primary, #fff)")
      .text((d) => (d.name.length > 16 ? d.name.slice(0, 14) + "…" : d.name));

    // Percentage labels
    g.selectAll(".label-pct")
      .data(courseStats)
      .enter()
      .append("text")
      .attr("class", "label-pct")
      .attr("x", innerW + 6)
      .attr("y", (d) => y(d.name) + y.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("font-size", "12px")
      .attr("font-weight", "600")
      .attr("fill", (d) => masteryColor(d.mastery))
      .text((d) => `${d.mastery}%`);
  }, [courseStats]);

  return <svg ref={ref} style={{ width: "100%", display: "block" }} />;
};

// ─── 3. Grouped Bar Chart — cards by CDA level (mastered vs learning vs new) ──
const CDAGroupedChart = ({ cdaStats }) => {
  const ref = useRef(null);

  useEffect(() => {
    if (!ref.current) return;

    const margin = { top: 16, right: 16, bottom: 32, left: 32 };
    const W = ref.current.parentElement?.clientWidth || 400;
    const H = 200;
    const innerW = W - margin.left - margin.right;
    const innerH = H - margin.top - margin.bottom;

    d3.select(ref.current).selectAll("*").remove();

    const svg = d3.select(ref.current).attr("width", W).attr("height", H);
    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const groups = ["mastered", "learning", "new"];
    const groupColors = {
      mastered: "#4caf82",
      learning: "#e8a045",
      new: "#5c9fe8",
    };

    const levels = cdaStats.map((d) => `CDA ${d.level}`);
    const maxVal = d3.max(cdaStats, (d) => d.total) || 1;

    const x0 = d3
      .scaleBand()
      .domain(levels)
      .range([0, innerW])
      .padding(0.2);

    const x1 = d3
      .scaleBand()
      .domain(groups)
      .range([0, x0.bandwidth()])
      .padding(0.08);

    const y = d3.scaleLinear().domain([0, maxVal]).nice().range([innerH, 0]);

    // Y axis
    g.append("g")
      .call(
        d3
          .axisLeft(y)
          .ticks(4)
          .tickSize(-innerW)
          .tickFormat(d3.format("d"))
      )
      .call((ax) => ax.select(".domain").remove())
      .call((ax) =>
        ax
          .selectAll(".tick line")
          .attr("stroke", "var(--border, rgba(255,255,255,0.08))")
      )
      .call((ax) =>
        ax
          .selectAll(".tick text")
          .attr("fill", "var(--text-secondary, #888)")
          .attr("font-size", "10px")
      );

    // X axis labels
    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x0).tickSize(0))
      .call((ax) => ax.select(".domain").remove())
      .call((ax) =>
        ax
          .selectAll(".tick text")
          .attr("fill", "var(--text-secondary, #888)")
          .attr("font-size", "11px")
      );

    // CDA-level colour dots on x-axis
    cdaStats.forEach((d, i) => {
      g.append("circle")
        .attr("cx", x0(`CDA ${d.level}`) + x0.bandwidth() / 2)
        .attr("cy", innerH + 22)
        .attr("r", 4)
        .attr("fill", CDA_COLORS[d.level]);
    });

    // Grouped bars
    const levelGroups = g
      .selectAll(".level-group")
      .data(cdaStats)
      .enter()
      .append("g")
      .attr("transform", (d) => `translate(${x0(`CDA ${d.level}`)},0)`);

    const barData = (d) => [
      { key: "mastered", value: d.mastered },
      { key: "learning", value: d.learning ?? d.total - d.mastered },
      { key: "new", value: d.newCards ?? 0 },
    ];

    levelGroups
      .selectAll("rect")
      .data((d) => barData(d))
      .enter()
      .append("rect")
      .attr("x", (d) => x1(d.key))
      .attr("y", innerH)
      .attr("width", x1.bandwidth())
      .attr("rx", 3)
      .attr("fill", (d) => groupColors[d.key])
      .attr("opacity", 0.85)
      .transition()
      .duration(700)
      .ease(d3.easeCubicOut)
      .attr("y", (d) => y(d.value))
      .attr("height", (d) => innerH - y(d.value));
  }, [cdaStats]);

  return <svg ref={ref} style={{ width: "100%", display: "block" }} />;
};

// ─── Main Progress Component ──────────────────────────────────────────────────
const Progress = ({ cards = [] }) => {
  const stats = useMemo(() => {
    const total = cards.length;
    const mastered = cards.filter((c) => c.mastery_status === "mastered").length;
    const learning = cards.filter((c) => c.mastery_status === "learning").length;
    const newCards = cards.filter((c) => c.mastery_status === "new").length;
    const avgEF = total
      ? (cards.reduce((sum, c) => sum + (c.ease_factor || 0), 0) / total).toFixed(2)
      : 0;
    const avgCDA = total
      ? (cards.reduce((sum, c) => sum + (c.cda_score || 0), 0) / total).toFixed(1)
      : 0;
    return { total, mastered, learning, newCards, avgEF, avgCDA };
  }, [cards]);

  const courseStats = useMemo(() => {
    const map = {};
    cards.forEach((c) => {
      if (!map[c.course_name]) {
        map[c.course_name] = { total: 0, mastered: 0, learning: 0, newCards: 0, efSum: 0 };
      }
      map[c.course_name].total++;
      map[c.course_name].efSum += c.ease_factor || 0;
      if (c.mastery_status === "mastered") map[c.course_name].mastered++;
      else if (c.mastery_status === "learning") map[c.course_name].learning++;
      else map[c.course_name].newCards++;
    });
    return Object.entries(map).map(([name, s]) => ({
      name,
      ...s,
      mastery: s.total ? Math.round((s.mastered / s.total) * 100) : 0,
      avgEF: s.total ? (s.efSum / s.total).toFixed(2) : 0,
    }));
  }, [cards]);

  const cdaStats = useMemo(() => {
    return [1, 2, 3, 4, 5].map((level) => {
      const levelCards = cards.filter((c) => getCdaLevel(c.cda_score) === level);
      const mastered = levelCards.filter((c) => c.mastery_status === "mastered").length;
      const learning = levelCards.filter((c) => c.mastery_status === "learning").length;
      const newCards = levelCards.filter((c) => c.mastery_status === "new").length;
      const mastery = levelCards.length
        ? Math.round((mastered / levelCards.length) * 100)
        : 0;
      return { level, total: levelCards.length, mastered, learning, newCards, mastery };
    });
  }, [cards]);

  if (cards.length === 0) {
    return (
      <div className="progress-page">
        <div className="page-header">
          <h1 className="page-header__title">Progress</h1>
          <p className="page-header__subtitle">
            Track your mastery across courses and difficulty levels
          </p>
        </div>
        <div className="progress-page__empty">
          <BarChart2 size={40} strokeWidth={1.2} />
          <p>No data yet</p>
          <span>Generate and study cards to see your progress here</span>
        </div>
      </div>
    );
  }

  return (
    <div className="progress-page">
      <div className="page-header">
        <h1 className="page-header__title">Progress</h1>
        <p className="page-header__subtitle">
          {stats.total} cards across {courseStats.length} course
          {courseStats.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* ── Overview Stat Cards ── */}
      <div className="progress-page__stat-row">
        <div className="progress-stat card">
          <div className="progress-stat__icon" style={{ background: "rgba(92,159,232,0.12)", color: "#5c9fe8" }}>
            <Layers size={16} />
          </div>
          <div className="progress-stat__val">{stats.total}</div>
          <div className="progress-stat__label">Total Cards</div>
        </div>
        <div className="progress-stat card">
          <div className="progress-stat__icon" style={{ background: "rgba(76,175,130,0.12)", color: "#4caf82" }}>
            <Award size={16} />
          </div>
          <div className="progress-stat__val">{stats.mastered}</div>
          <div className="progress-stat__label">Mastered</div>
        </div>
        <div className="progress-stat card">
          <div className="progress-stat__icon" style={{ background: "rgba(232,160,69,0.12)", color: "#e8a045" }}>
            <Brain size={16} />
          </div>
          <div className="progress-stat__val">{stats.learning}</div>
          <div className="progress-stat__label">Learning</div>
        </div>
        <div className="progress-stat card">
          <div className="progress-stat__icon" style={{ background: "rgba(232,160,69,0.12)", color: "#e8a045" }}>
            <TrendingUp size={16} />
          </div>
          <div className="progress-stat__val">{stats.avgEF}</div>
          <div className="progress-stat__label">Avg Ease Factor</div>
        </div>
        <div className="progress-stat card">
          <div className="progress-stat__icon" style={{ background: "rgba(224,92,92,0.12)", color: "#e05c5c" }}>
            <BarChart2 size={16} />
          </div>
          <div className="progress-stat__val">{stats.avgCDA}</div>
          <div className="progress-stat__label">Avg CDA Score</div>
        </div>
      </div>

      {/* ── Row 1: Donut + Course Mastery ── */}
      <div className="progress-page__grid">
        {/* Donut — overall mastery breakdown */}
        <div className="card progress-panel">
          <h2 className="progress-panel__title">
            <Award size={15} />
            Mastery Breakdown
          </h2>
          <DonutChart
            mastered={stats.mastered}
            learning={stats.learning}
            newCards={stats.newCards}
          />
        </div>

        {/* Horizontal bars — mastery % per course */}
        <div className="card progress-panel">
          <h2 className="progress-panel__title">
            <Layers size={15} />
            Mastery by Course
          </h2>
          <div className="progress-panel__chart-wrap">
            <CourseMasteryChart courseStats={courseStats} />
          </div>
        </div>
      </div>

      {/* ── Row 2: CDA Grouped Bar Chart (full width) ── */}
      <div className="card progress-panel progress-panel--full">
        <h2 className="progress-panel__title">
          <BarChart2 size={15} />
          Cards by Difficulty Level
        </h2>

        {/* Legend */}
        <div className="d3-legend-row">
          {[
            { label: "Mastered", color: "#4caf82" },
            { label: "Learning", color: "#e8a045" },
            { label: "New", color: "#5c9fe8" },
          ].map(({ label, color }) => (
            <div key={label} className="d3-legend-item">
              <span className="d3-legend-dot" style={{ background: color }} />
              <span className="d3-legend-label">{label}</span>
            </div>
          ))}
        </div>

        <div className="progress-panel__chart-wrap">
          <CDAGroupedChart cdaStats={cdaStats} />
        </div>

        {/* CDA level labels row */}
        <div className="d3-cda-labels">
          {[
            { level: 1, label: "Very Easy" },
            { level: 2, label: "Easy" },
            { level: 3, label: "Moderate" },
            { level: 4, label: "Hard" },
            { level: 5, label: "Very Hard" },
          ].map(({ level, label }) => (
            <div key={level} className="d3-cda-label-item">
              <span
                className="d3-cda-label-dot"
                style={{ background: CDA_COLORS[level] }}
              />
              <span>{label}</span>
              <span className="d3-cda-label-count">
                {cdaStats.find((d) => d.level === level)?.total ?? 0} cards
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Progress;
