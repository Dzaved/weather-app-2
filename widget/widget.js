// Vienna weather: now, a wind vane, the next hours. Data: GeoSphere AROME via Open-Meteo, best_match fills its gaps.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const draw = (d, w, h, paint) => Path({ d, width: w, height: h, ...paint });
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };

const LAT = 48.21, LON = 16.37, TZ = "Europe/Vienna";
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0B3D91", "#06214F"), WELL = P("#0A3480", "#051B42");
const INK = "#FFFFFF", GRAY = "#FFFFFFC7", MUTED = "#FFFFFFA0", ACCENT = "#FFA45C", RAIN = "#8FCBFF", TRACK = "#FFFFFF2E";
const CUR = ["temperature_2m", "precipitation", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m"];
const HR = ["temperature_2m", "precipitation", "precipitation_probability", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m"];
const nil = v => v === null || v === undefined;
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"], compass = d => COMPASS[Math.round((((d % 360) + 360) % 360) / 45) % 8];
const ARROW = [["M", 0.5, 0.08], ["L", 0.75, 0.46], ["L", 0.56, 0.46], ["L", 0.56, 0.92], ["L", 0.44, 0.92], ["L", 0.44, 0.46], ["L", 0.25, 0.46], ["Z"]];   // points where the wind blows to
const VANE = [["M", 0.42, 0], ["L", 0.58, 0], ["L", 0.5, 0.12], ["Z"]];   // sits on the ring at the side the wind comes from
const unitsOf = ctx => ({ t: ctx.units.temperature === "fahrenheit" ? "fahrenheit" : "celsius", w: ctx.units.system === "metric" ? "kmh" : "mph", p: ctx.units.system === "us" ? "inch" : "mm" });
const labelsOf = q => ({ t: q.t === "fahrenheit" ? "°F" : "°C", w: q.w === "kmh" ? "km/h" : "mph", p: q.p });
const api = (model, q, cur, hr) => "https://api.open-meteo.com/v1/forecast?latitude=" + LAT + "&longitude=" + LON + "&models=" + model
  + (cur.length ? "&current=" + cur.join(",") : "") + (hr.length ? "&hourly=" + hr.join(",") : "")
  + "&forecast_hours=48&timezone=Europe%2FVienna&timeformat=unixtime&temperature_unit=" + q.t + "&wind_speed_unit=" + q.w + "&precipitation_unit=" + q.p;
const get = async (url, name) => { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status + " for " + name + ": " + (await r.text()).slice(0, 200)); return r.json(); };

const deg = (v, u) => (nil(v) ? "–" : Math.round(v) + u);
const num = v => (nil(v) ? "–" : String(Math.round(v)));
const amount = (v, p) => (nil(v) ? "–" : p === "inch" ? v.toFixed(2) + " in" : v.toFixed(1) + " mm");
const pct = v => Math.round(v) + "%";
const rain = (x, p) => "Rain " + amount(x.p, p) + (nil(x.pp) ? "" : " · " + pct(x.pp));
const wet = h => h.p > 0 || h.pp > 0;
const hourOf = (ms, ctx) => { const is12 = ctx.units.hours === 12; return formatOf(is12 ? ctx.locale : "en-GB", is12 ? { hour: "numeric", hour12: true, timeZone: TZ } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ }).format(new Date(ms)).replace(" ", ""); };

// The values for this moment: the current reading in its own hour, else that hour of the forecast.
const nowOf = (w, now) => {
  if (!w) return {};
  const h = w.hours.find(x => x.at <= now && now < x.at + 3600000);
  const live = !nil(w.cur.temp) && w.cur.at > 0 && (h ? Math.floor(w.cur.at / 3600000) * 3600000 === h.at : now - w.cur.at < 3600000);
  return live || !h ? { ...w.cur, pp: h ? h.pp : null } : h;
};
const ahead = (w, now, n) => (w ? w.hours.filter(h => h.at + 3600000 > now).slice(0, n) : []);
const lockData = ctx => { const w = ctx.state.w; return { x: nowOf(w, ctx.now), u: w ? w.u : labelsOf(unitsOf(ctx)) }; };
const lockLine = { font: 15, lineLimit: 1, minScale: 0.6 };

widget = {
  layout: 2,
  initialState: { w: null },
  refreshMinutes: 30,
  async load(ctx) {
    const q = unitsOf(ctx), d = await get(api("geosphere_arome_austria", q, CUR, HR), "forecast");
    const cur = d.current ?? {}, hr = d.hourly ?? {};
    if (!Array.isArray(hr.time) || !hr.time.length || (nil(cur.temperature_2m) && !(hr.temperature_2m ?? []).some(v => !nil(v)))) throw new Error("Forecast has no temperature");
    // Any value the Austrian model leaves empty comes from best_match
    const missC = CUR.filter(k => nil(cur[k])), missH = HR.filter(k => !Array.isArray(hr[k]) || hr[k].some(nil));
    if (missC.length || missH.length) {
      try {
        const f = await get(api("best_match", q, missC, missH), "fallback");
        missC.forEach(k => { if (!nil(f.current?.[k])) cur[k] = f.current[k]; });
        const at = new Map((f.hourly?.time ?? []).map((t, i) => [t, i]));
        missH.forEach(k => { const src = f.hourly?.[k]; if (src) hr[k] = hr.time.map((t, i) => (nil(hr[k]?.[i]) ? (at.has(t) ? src[at.get(t)] ?? null : null) : hr[k][i])); });
      } catch (e) { console.log("Fallback failed: " + e.message); }
    }
    const v = (k, i) => hr[k]?.[i] ?? null;
    ctx.state.w = { at: ctx.now, u: labelsOf(q),
      cur: { at: (cur.time ?? 0) * 1000, temp: cur.temperature_2m ?? null, p: cur.precipitation ?? null, wind: cur.wind_speed_10m ?? null, gust: cur.wind_gusts_10m ?? null, dir: cur.wind_direction_10m ?? null },
      hours: hr.time.map((t, i) => ({ at: t * 1000, temp: v("temperature_2m", i), p: v("precipitation", i), pp: v("precipitation_probability", i), wind: v("wind_speed_10m", i), gust: v("wind_gusts_10m", i), dir: v("wind_direction_10m", i) })) };
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) { const next = Math.ceil((ctx.now + 1000) / 3600000) * 3600000; return Array.from({ length: 6 }, (_, i) => ({ at: next + i * 3600000, state: {} })); },   // "now" and the hour rows move on between loads
  render(ctx) {
    const f = ctx.family, H = ctx.height, w = ctx.state.w, x = nowOf(w, ctx.now), u = w ? w.u : labelsOf(unitsOf(ctx));
    const S = system({ ground: GROUND, well: WELL, ink: INK, gray: GRAY, accent: ACCENT, muted: MUTED }), root = { ...S.root, design: "rounded" };
    const stale = w && ctx.now - w.at > 3600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
    const place = stale && f !== "small" ? HStack({ spacing: 4 }, S.second("Vienna ·"), Text({ date: w.at, style: "relative", font: 15, color: GRAY, lineLimit: 1 })) : S.second("Vienna");
    const hero = VStack({ align: "leading", spacing: 2 }, place, S.t(deg(x.temp, u.t), 34, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.8 }));
    // The motif: a wind vane. Ring track, an orange pointer at the side the wind comes from, the speed inside.
    const dial = (d, big) => { const lw = big ? 6 : 4; return ZStack({ width: d, height: d },
      Circle({ stroke: TRACK, lineWidth: lw, width: d - lw, height: d - lw }),
      draw(VANE, d, d, { fill: ACCENT, rotation: x.dir ?? 0, hidden: nil(x.dir), label: nil(x.dir) ? "Wind direction unknown" : "Wind from " + compass(x.dir) }),
      big ? S.t(num(x.wind) + " " + u.w, 15, "semibold", { contentTransition: "numericText" }) : null); };

    if (f === "small") return VStack({ ...root, align: "leading", spacing: 0 }, hero, Spacer({ minLength: 4 }),
      HStack({ spacing: 8, ...LEFT }, dial(44, false), VStack({ align: "leading", spacing: 4 },
        S.t(num(x.wind) + " " + u.w, 13, "semibold"), S.second(nil(x.pp) ? (nil(x.p) ? "Rain –" : amount(x.p, u.p)) : "Rain " + pct(x.pp), 13))));

    const again = align => S.round("arrow-clockwise", "Refresh", "refresh", {}, { frameAlign: align });
    const top = (h, d, refresh = true) => HStack({ spacing: 16, height: h, maxWidth: "infinity" }, dial(d, true),
      VStack({ align: "leading", spacing: 0, ...FULL },
        HStack({ align: "top", ...LEFT }, hero, Spacer({ minLength: 0 }), refresh ? again("topTrailing") : null),
        Spacer({ minLength: 4 }),
        S.t(rain(x, u.p), 15, "semibold", LEFT),
        S.second("Gusts " + num(x.gust) + " " + u.w, 15, { ...LEFT, padding: { top: 6 } })));
    if (f === "medium") return VStack({ ...root }, top(H - 40, 100));

    const xl = f === "extraLarge", wide = f === "extraWide", TOP = 108, CH = 110, n = wide || xl ? 7 : 5;
    const rowH = (H - 40 - 32 - (wide ? 0 : TOP + 16 + (xl ? CH + 16 : 0))) / n;
    const row = (h, i) => HStack({ spacing: 8, height: rowH, maxWidth: "infinity" },
      S.t(i === 0 && h.at <= ctx.now ? "Now" : hourOf(h.at, ctx), 13, "semibold", { width: 44, frameAlign: "leading", monospacedDigit: true }),
      S.t(deg(h.temp, u.t), 13, "semibold", { width: 48, frameAlign: "trailing", monospacedDigit: true }),
      S.t(wet(h) ? (nil(h.pp) ? "" : pct(h.pp) + " · ") + amount(h.p, u.p) : "Dry", 13, "regular", { color: wet(h) ? RAIN : MUTED, ...LEFT }),
      HStack({ spacing: 4, width: 80, frameAlign: "trailing" },
        draw(ARROW, 15, 15, { fill: GRAY, rotation: (h.dir ?? 0) + 180, hidden: nil(h.dir), label: nil(h.dir) ? "Wind" : "Wind from " + compass(h.dir) }),
        S.second(num(h.wind) + " " + u.w, 13, { monospacedDigit: true })));
    const hours = ahead(w, ctx.now, 24);
    const list = hours.length
      ? List({ id: "hours", spacing: 0 }, Header({ height: 32, padding: { trailing: wide ? 32 : 0 } }, S.t("Next hours", 17, "semibold", { ...LEFT, minScale: 0.8 })), hours.map(row))
      : VStack({ spacing: 8, ...FULL }, Icon("cloud", { font: 28, style: "duotone", color: GRAY, fill: TRACK, label: "No forecast" }), S.second("Forecast on its way", 15));
    // Extra large adds 48 hours at once: the temperature line, and the rain chance of each hour as dots.
    const chart = () => { const hs = ahead(w, ctx.now, 48), temps = hs.map(h => h.temp).filter(v => !nil(v)), lo = Math.min(...temps), hi = Math.max(...temps);
      return VStack({ spacing: 6, height: CH, maxWidth: "infinity" },
        HStack({ maxWidth: "infinity" }, S.t("Next " + hs.length + " hours", 15, "semibold"), Spacer({ minLength: 8 }), S.second("Low " + deg(lo, u.t) + " · High " + deg(hi, u.t), 13)),
        Chart({ type: "line", data: temps, color: ACCENT, smooth: true, lineWidth: 3, xAxis: false, yAxis: false, mark: { at: 0, dot: 8 }, height: 48, maxWidth: "infinity", label: "Temperature, next hours" }),
        Dots({ data: hs.map(h => (nil(h.pp) ? 0 : h.pp / 100)), columns: hs.length, gap: 0.3, shape: "rounded", color: RAIN, maxWidth: "infinity", label: "Rain chance by hour" }),
        Spacer({ minLength: 0 }),
        HStack({ maxWidth: "infinity" }, S.second("Now", 13, { color: MUTED }), Spacer({ minLength: 0 }), S.second("Rain chance", 13, { color: RAIN }), Spacer({ minLength: 0 }), S.second("+" + hs.length + " h", 13, { color: MUTED }))); };
    const showChart = w && ahead(w, ctx.now, 48).filter(h => !nil(h.temp)).length > 1;

    if (wide) return HStack({ ...root, spacing: 32, align: "top" },
      VStack({ spacing: 16, ...FULL }, top(TOP, 100, false), showChart ? chart() : null, Spacer({ minLength: 0 })),
      ZStack({ align: "topTrailing", ...FULL }, list, ZStack({ height: 32 }, again("trailing"))));
    return VStack({ ...root, spacing: 16 }, top(TOP, 100), xl && showChart ? chart() : null, list);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const { x, u } = lockData(ctx); return VStack({ spacing: 0 }, Icon("thermometer", { font: 15, label: "Temperature" }), Text(deg(x.temp, u.t), { ...lockLine, font: 17, weight: "semibold" })); },
    rectangular: ctx => { const { x, u } = lockData(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("Vienna " + deg(x.temp, u.t), { ...lockLine, weight: "semibold" }),
      Text(rain(x, u.p), lockLine),
      Text("Wind " + num(x.wind) + " " + u.w + (nil(x.dir) ? "" : " " + compass(x.dir)), lockLine)); },
    inline: ctx => { const { x, u } = lockData(ctx); return Text("Vienna " + deg(x.temp, u.t) + (nil(x.pp) ? "" : " · rain " + pct(x.pp))); },
  },
};
