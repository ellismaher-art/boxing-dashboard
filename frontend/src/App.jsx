import { useState, useEffect, useCallback, useRef } from "react";
import {
  LineChart, Line, BarChart, Bar, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PolarRadiusAxis, Cell
} from "recharts";

// ── API base — reads from Vercel env var, falls back to localhost ──
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001";

// ── colours ────────────────────────────────────────────────────
const C = {
  bg:"#0a0a0a", card:"#161616", border:"#222222",
  gold:"#D4AF37", goldDim:"#8a7220", red:"#C0392B",
  white:"#F5F5F0", muted:"#777777", green:"#27AE60", blue:"#2980B9",
};

const DAYS  = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const HOURS = Array.from({length:24},(_,i)=>i);

// ── seed / fallback ────────────────────────────────────────────
const seedFollowers = () => { const b=12400,r=[]; for(let i=29;i>=0;i--){ const d=new Date(); d.setDate(d.getDate()-i); r.push({date:d.toLocaleDateString("en-GB",{day:"2-digit",month:"short"}),followers:Math.round(b+(29-i)*47+Math.sin(i)*120)}); } return r; };
const TYPES = ["Highlight Reel","Fight Preview","Meme","Infographic","Reel","Breakdown","Poll","Carousel"];
const seedContent = () => TYPES.map(t=>({type:t,avgLikes:Math.round(800+Math.random()*2200),avgComments:Math.round(30+Math.random()*180),posts:Math.round(3+Math.random()*14),engRate:+(2+Math.random()*6).toFixed(2)}));
const seedHeatmap = () => { const d={}; DAYS.forEach(day=>{ d[day]={}; HOURS.forEach(h=>{ d[day][h]=Math.round(Math.random()*60); }); }); ["Tue","Thu"].forEach(day=>[18,19,20,21].forEach(h=>{ d[day][h]=Math.round(75+Math.random()*25); })); ["Sat"].forEach(day=>[13,14,15,16].forEach(h=>{ d[day][h]=Math.round(65+Math.random()*30); })); return d; };
const DEMO = { metrics:{followers:12847,followersWoW:3.4,engRate:4.7,engWoW:0.3,avgLikes:1243,avgComments:67,topPost:{caption:"Inoue vs Nery full breakdown",engRate:"11.2%",likes:5420,comments:312,url:"#"}}, contentStats:seedContent(), heatmap:seedHeatmap(), history:seedFollowers(), profile:{username:"boxingmedia",followers:12847} };

// ── helpers ────────────────────────────────────────────────────
const pct  = v => (v>0?"+":"")+v+"%";
const fmt  = n => n>=1_000_000?(n/1_000_000).toFixed(1)+"M":n>=1000?(n/1000).toFixed(1)+"K":String(n??0);
const ago  = iso => { const m=Math.round((Date.now()-new Date(iso))/60000); return m<60?`${m}m ago`:`${Math.round(m/60)}h ago`; };
const heat = v => v<20?"#1a1a1a":v<40?"#2d1a0a":v<60?"#6b3a10":v<80?"#b06020":C.gold;

// ── AI insight ─────────────────────────────────────────────────
async function fetchInsight(prompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514", max_tokens: 1000,
      system: `You are a boxing media Instagram growth expert. Return ONLY valid JSON (no markdown) with keys: summary (string, 2 sentences), wins (array of 3 strings), actions (array of 3 strings), risk (string).`,
      messages: [{ role:"user", content: prompt }]
    })
  });
  const data = await res.json();
  const text = data.content?.find(b=>b.type==="text")?.text || "{}";
  return JSON.parse(text.replace(/```json|```/g,"").trim());
}

// ══════════════════════════════════════════════════════════════
export default function App({ onLogout }) {
  const [data, setData]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [apiLive, setApiLive]     = useState(false);
  const [status, setStatus]       = useState(null);
  const [tab, setTab]             = useState("overview");
  const [insight, setInsight]     = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [scraping, setScraping]   = useState(false);
  const [scrapeMsg, setScrapeMsg] = useState("");
  const pollRef = useRef(null);

  const fetchData = useCallback(async () => {
    try {
      const [liveRes, statusRes] = await Promise.all([
        fetch(`${API_BASE}/api/live`),
        fetch(`${API_BASE}/api/status`),
      ]);
      if (!liveRes.ok) throw new Error("API unreachable");
      const live   = await liveRes.json();
      const status = await statusRes.json();
      setData({
        metrics:     live.metrics,
        contentStats: live.contentStats || [],
        heatmap:     live.heatmap || seedHeatmap(),
        history:     (live.history||[]).map(s=>({date:s.date,followers:s.followers})),
        profile:     live.profile || {},
        scrapedAt:   live.scrapedAt,
      });
      setStatus(status);
      setApiLive(true);
    } catch {
      setData(DEMO);
      setApiLive(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    pollRef.current = setInterval(fetchData, 5*60*1000);
    return () => clearInterval(pollRef.current);
  }, [fetchData]);

  async function triggerScrape() {
    setScraping(true); setScrapeMsg("");
    try {
      const res = await fetch(`${API_BASE}/api/scrape/trigger`, { method:"POST" });
      setScrapeMsg(res.status===409 ? "Already running…" : "Started — updates in ~2 min");
    } catch { setScrapeMsg("API unreachable"); }
    setScraping(false);
    setTimeout(()=>setScrapeMsg(""),5000);
  }

  async function runAI() {
    if (!data) return;
    setAiLoading(true);
    try {
      const top3 = [...(data.contentStats||[])].sort((a,b)=>b.engRate-a.engRate).slice(0,3);
      const r = await fetchInsight(
        `Boxing Instagram @${data.profile?.username||"page"}:
Followers: ${fmt(data.metrics?.followers)} (${pct(data.metrics?.followersWoW||0)} WoW)
Engagement: ${data.metrics?.engRate}% (${pct(data.metrics?.engWoW||0)} WoW)
Avg likes: ${data.metrics?.avgLikes}, Avg comments: ${data.metrics?.avgComments}
Top content: ${top3.map(c=>`${c.type} ${c.engRate}%`).join(", ")}
Top post: "${data.metrics?.topPost?.caption||"n/a"}" at ${data.metrics?.topPost?.engRate||"n/a"}`
      );
      setInsight(r);
    } catch { setInsight({summary:"Could not load AI insight.",wins:[],actions:[],risk:"Check API connection"}); }
    setAiLoading(false);
  }

  const topContent = data ? [...(data.contentStats||[])].sort((a,b)=>b.engRate-a.engRate) : [];
  const bestHour = (() => {
    if (!data?.heatmap) return {day:"Tue",hour:19};
    let best={score:0,day:"Tue",hour:19};
    DAYS.forEach(d=>HOURS.forEach(h=>{ if((data.heatmap[d]?.[h]||0)>best.score) best={score:data.heatmap[d][h],day:d,hour:h}; }));
    return best;
  })();

  if (loading) return (
    <div style={{background:C.bg,minHeight:"100dvh",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'DM Mono',monospace"}}>
      <div style={{textAlign:"center",color:C.gold}}>
        <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:"clamp(32px,8vw,56px)",letterSpacing:".08em"}}>BOXING MEDIA</div>
        <div style={{fontSize:11,color:C.muted,letterSpacing:".2em",marginTop:8,animation:"pulse 1.5s infinite"}}>LOADING…</div>
      </div>
    </div>
  );

  const TABS = ["overview","content","timing","growth"];

  return (
    <div style={{fontFamily:"'DM Mono','Courier New',monospace",background:C.bg,minHeight:"100dvh",color:C.white,paddingBottom:80}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Bebas+Neue&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        html{-webkit-text-size-adjust:100%;}
        ::-webkit-scrollbar{width:3px;height:3px;} ::-webkit-scrollbar-track{background:#111;} ::-webkit-scrollbar-thumb{background:#333;}
        .card{background:${C.card};border:1px solid ${C.border};border-radius:2px;padding:16px 20px;}
        .ai-btn{background:${C.gold};color:#000;border:none;font-family:inherit;font-size:11px;font-weight:500;letter-spacing:.1em;text-transform:uppercase;padding:10px 20px;cursor:pointer;border-radius:1px;white-space:nowrap;}
        .ai-btn:disabled{opacity:.4;cursor:not-allowed;}
        .out-btn{background:none;border:1px solid ${C.border};color:${C.muted};font-family:inherit;font-size:11px;letter-spacing:.1em;text-transform:uppercase;padding:8px 16px;cursor:pointer;border-radius:1px;white-space:nowrap;}
        .out-btn:disabled{opacity:.4;}
        .tab-btn{flex:1;background:none;border:none;border-bottom:2px solid transparent;font-family:inherit;font-size:10px;letter-spacing:.1em;text-transform:uppercase;cursor:pointer;padding:10px 4px;color:${C.muted};transition:all .2s;}
        .tab-btn.active{color:${C.gold};border-bottom:2px solid ${C.gold};}
        .fade{animation:fadeUp .3s ease both;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
        .blink{animation:pulse 1.8s infinite;}
        /* mobile tab bar fixed at bottom */
        @media(max-width:640px){
          .tab-bar{position:fixed;bottom:0;left:0;right:0;background:#0d0d0d;border-top:1px solid ${C.border};z-index:100;display:flex;padding:0 8px;}
          .header-actions{flex-direction:column;gap:8px;align-items:flex-end;}
        }
        @media(min-width:641px){
          .tab-bar{display:flex;border-bottom:1px solid ${C.border};background:#0d0d0d;}
          .header-actions{flex-direction:row;}
        }
        .kpi-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:20px;}
        @media(min-width:768px){.kpi-grid{grid-template-columns:repeat(4,1fr);}}
        .two-col{display:grid;grid-template-columns:1fr;gap:12px;}
        @media(min-width:768px){.two-col{grid-template-columns:2fr 1fr;}}
        .three-col{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
        @media(min-width:768px){.three-col{grid-template-columns:2fr 1.2fr;}}
        .heat-row{display:flex;align-items:center;margin-bottom:3px;}
        .mono-num{font-family:'Bebas Neue',sans-serif;}
      `}</style>

      {/* ── header ── */}
      <div style={{background:"#0d0d0d",borderBottom:`1px solid ${C.border}`,padding:"16px 20px 0"}}>
        <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:12}}>
          <div>
            <div className="mono-num" style={{fontSize:"clamp(22px,5vw,30px)",letterSpacing:".06em",lineHeight:1}}>
              BOXING MEDIA <span style={{color:C.gold}}>ANALYTICS</span>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:8,marginTop:5}}>
              <div style={{width:6,height:6,borderRadius:"50%",background:apiLive?C.green:C.muted}} className={apiLive?"blink":""}/>
              <span style={{fontSize:9,color:apiLive?C.green:C.muted,letterSpacing:".12em",textTransform:"uppercase"}}>
                {apiLive ? `LIVE · ${data?.scrapedAt?ago(data.scrapedAt):""}` : "DEMO DATA"}
              </span>
              {status && <span style={{fontSize:9,color:C.muted}}>· next {new Date(status.nextScheduled).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})}</span>}
            </div>
          </div>
          <div className="header-actions" style={{display:"flex",gap:8}}>
            <button className="out-btn" onClick={triggerScrape} disabled={scraping}>
              {scraping?"…":"↻"}
            </button>
            <button className="ai-btn" onClick={runAI} disabled={aiLoading}>
              {aiLoading?<span className="blink">…</span>:"⚡ AI"}
            </button>
            {onLogout && (
              <button className="out-btn" onClick={onLogout} title="Log out" style={{padding:"8px 12px"}}>
                ⏻
              </button>
            )}
          </div>
        </div>
        {scrapeMsg && <div style={{fontSize:10,color:C.gold,marginBottom:8,paddingBottom:4}}>{scrapeMsg}</div>}

        {!apiLive && (
          <div style={{background:"#1a0f00",border:`1px solid ${C.goldDim}`,borderRadius:2,padding:"8px 12px",marginBottom:8,fontSize:10,color:C.gold,lineHeight:1.5}}>
            ⚠ API offline — showing demo data. Deploy backend to Railway and set <code style={{background:"#2a1a00",padding:"1px 4px"}}>VITE_API_URL</code>.
          </div>
        )}

        {/* tab bar — desktop inline, mobile fixed bottom */}
        <div className="tab-bar">
          {TABS.map(t=>(
            <button key={t} className={`tab-btn${tab===t?" active":""}`} onClick={()=>setTab(t)}>{t}</button>
          ))}
        </div>
      </div>

      <div style={{padding:"20px 20px"}}>

        {/* ── AI panel ── */}
        {insight && (
          <div className="fade" style={{background:"#0f110a",border:`1px solid ${C.goldDim}`,borderRadius:2,padding:16,marginBottom:20}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:10}}>
              <span style={{fontSize:10,color:C.gold,letterSpacing:".15em",textTransform:"uppercase"}}>⚡ AI Insight</span>
              <button onClick={()=>setInsight(null)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:20,lineHeight:1,padding:"0 4px"}}>×</button>
            </div>
            <p style={{fontSize:12,color:C.white,lineHeight:1.6,marginBottom:14}}>{insight.summary}</p>
            <div style={{display:"grid",gridTemplateColumns:"1fr",gap:12}}>
              {[
                {label:"What's Working",color:C.green,items:insight.wins?.map(w=>`✓ ${w}`)},
                {label:"Next Actions",  color:C.gold,  items:insight.actions?.map((a,i)=>`${i+1}. ${a}`)},
                {label:"Watch Out",     color:C.red,   items:[`⚠ ${insight.risk}`]},
              ].map(s=>(
                <div key={s.label}>
                  <div style={{fontSize:9,color:s.color,letterSpacing:".15em",marginBottom:6,textTransform:"uppercase"}}>{s.label}</div>
                  {s.items?.map((item,i)=><div key={i} style={{fontSize:11,color:C.white,marginBottom:4,lineHeight:1.5}}>{item}</div>)}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ OVERVIEW ══ */}
        {tab==="overview" && (
          <div className="fade">
            <div className="kpi-grid">
              {[
                {label:"Followers",    val:fmt(data.metrics?.followers),    delta:data.metrics?.followersWoW, sub:"total"},
                {label:"Eng. Rate",    val:(data.metrics?.engRate||0)+"%",  delta:data.metrics?.engWoW,       sub:"per post"},
                {label:"Avg Likes",    val:fmt(data.metrics?.avgLikes),     delta:null,                       sub:"per post"},
                {label:"Avg Comments", val:data.metrics?.avgComments||0,    delta:null,                       sub:"per post"},
              ].map(k=>(
                <div key={k.label} className="card">
                  <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:6}}>{k.label}</div>
                  <div className="mono-num" style={{fontSize:"clamp(28px,7vw,40px)",color:C.white,lineHeight:1}}>{k.val}</div>
                  {k.delta!=null && <div style={{fontSize:11,color:(k.delta||0)>0?C.green:C.red,marginTop:5}}>{pct(k.delta||0)} WoW</div>}
                  <div style={{fontSize:10,color:C.muted,marginTop:3}}>{k.sub}</div>
                </div>
              ))}
            </div>

            <div className="two-col">
              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:14}}>30-Day Follower Growth</div>
                <ResponsiveContainer width="100%" height={160}>
                  <LineChart data={data.history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e"/>
                    <XAxis dataKey="date" tick={{fill:C.muted,fontSize:8}} interval={Math.max(1,Math.floor(data.history.length/5))}/>
                    <YAxis tick={{fill:C.muted,fontSize:8}} tickFormatter={v=>fmt(v)} width={40}/>
                    <Tooltip contentStyle={{background:C.card,border:`1px solid ${C.border}`,fontSize:11}} labelStyle={{color:C.gold}}/>
                    <Line type="monotone" dataKey="followers" stroke={C.gold} strokeWidth={2} dot={false}/>
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:10}}>Top Post</div>
                {data.metrics?.topPost ? (
                  <>
                    <div style={{fontSize:11,color:C.white,lineHeight:1.4,marginBottom:10,fontStyle:"italic"}}>"{data.metrics.topPost.caption}"</div>
                    <div className="mono-num" style={{fontSize:44,color:C.gold,lineHeight:1}}>{data.metrics.topPost.engRate}</div>
                    <div style={{fontSize:10,color:C.muted,marginBottom:10}}>engagement rate</div>
                    <div style={{display:"flex",gap:16}}>
                      <div><div style={{fontSize:9,color:C.muted}}>Likes</div><div style={{fontSize:13}}>{fmt(data.metrics.topPost.likes)}</div></div>
                      <div><div style={{fontSize:9,color:C.muted}}>Comments</div><div style={{fontSize:13}}>{data.metrics.topPost.comments}</div></div>
                    </div>
                    {data.metrics.topPost.url && data.metrics.topPost.url!="#" && (
                      <a href={data.metrics.topPost.url} target="_blank" rel="noopener noreferrer"
                         style={{display:"block",marginTop:10,fontSize:9,color:C.goldDim,textDecoration:"none",letterSpacing:".1em"}}>VIEW ON INSTAGRAM →</a>
                    )}
                  </>
                ) : <div style={{fontSize:11,color:C.muted}}>No data yet</div>}
              </div>
            </div>
          </div>
        )}

        {/* ══ CONTENT ══ */}
        {tab==="content" && (
          <div className="fade">
            <div className="three-col" style={{marginBottom:12}}>
              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:14}}>Engagement by Content Type</div>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={topContent} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" horizontal={false}/>
                    <XAxis type="number" tick={{fill:C.muted,fontSize:8}} unit="%"/>
                    <YAxis type="category" dataKey="type" tick={{fill:C.white,fontSize:10}} width={90}/>
                    <Tooltip contentStyle={{background:C.card,border:`1px solid ${C.border}`,fontSize:11}}/>
                    <Bar dataKey="engRate" radius={[0,2,2,0]}>
                      {topContent.map((_,i)=><Cell key={i} fill={i===0?C.gold:i===1?"#a88a28":i===2?"#7a6420":"#3a3020"}/>)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:14}}>Performance Radar</div>
                <ResponsiveContainer width="100%" height={240}>
                  <RadarChart data={topContent.slice(0,6).map(c=>({type:c.type.slice(0,7),engRate:c.engRate}))}>
                    <PolarGrid stroke="#2a2a2a"/>
                    <PolarAngleAxis dataKey="type" tick={{fill:C.muted,fontSize:8}}/>
                    <PolarRadiusAxis tick={false} axisLine={false}/>
                    <Radar dataKey="engRate" stroke={C.gold} fill={C.gold} fillOpacity={0.15}/>
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* scrollable table on mobile */}
            <div className="card" style={{overflowX:"auto"}}>
              <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:14}}>Full Breakdown</div>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:400}}>
                <thead>
                  <tr style={{borderBottom:`1px solid ${C.border}`}}>
                    {["Type","Posts","Avg Likes","Avg Cmnts","Eng Rate"].map(h=>(
                      <th key={h} style={{padding:"6px 10px",textAlign:"left",fontSize:8,color:C.muted,letterSpacing:".1em",textTransform:"uppercase",fontWeight:400,whiteSpace:"nowrap"}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {topContent.map((c,i)=>(
                    <tr key={c.type} style={{borderBottom:`1px solid #1a1a1a`,background:i===0?"#1a1500":"transparent"}}>
                      <td style={{padding:"9px 10px",color:i===0?C.gold:C.white,whiteSpace:"nowrap"}}>
                        {c.type}{i===0&&<span style={{fontSize:8,marginLeft:6,color:C.gold}}>▲</span>}
                      </td>
                      <td style={{padding:"9px 10px",color:C.muted}}>{c.posts}</td>
                      <td style={{padding:"9px 10px"}}>{fmt(c.avgLikes||0)}</td>
                      <td style={{padding:"9px 10px"}}>{c.avgComments||0}</td>
                      <td style={{padding:"9px 10px",color:c.engRate>5?C.green:c.engRate>3?C.gold:C.muted,fontWeight:500}}>{c.engRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ══ TIMING ══ */}
        {tab==="timing" && (
          <div className="fade">
            <div style={{display:"grid",gridTemplateColumns:"1fr",gap:12,marginBottom:12}}>
              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:4}}>Post Timing Heatmap</div>
                <div style={{fontSize:10,color:C.muted,marginBottom:14}}>Gold = peak engagement from your posts</div>
                {/* hour labels */}
                <div style={{display:"flex",marginLeft:32,marginBottom:3,overflowX:"auto"}}>
                  {[0,3,6,9,12,15,18,21].map(h=>(
                    <div key={h} style={{flex:"0 0 12.5%",fontSize:8,color:C.muted,textAlign:"center"}}>{h}</div>
                  ))}
                </div>
                <div style={{overflowX:"auto"}}>
                  {DAYS.map(day=>(
                    <div key={day} className="heat-row">
                      <div style={{width:28,fontSize:9,color:C.muted,textAlign:"right",paddingRight:4,flexShrink:0}}>{day}</div>
                      <div style={{display:"flex",gap:1.5,flex:1,minWidth:200}}>
                        {HOURS.map(h=>(
                          <div key={h} title={`${day} ${h}:00`} style={{flex:1,height:18,borderRadius:1,background:heat(data.heatmap?.[day]?.[h]||0)}}/>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{display:"flex",gap:6,marginTop:10,alignItems:"center"}}>
                  <span style={{fontSize:8,color:C.muted}}>Low</span>
                  {[0,25,50,75,100].map(v=><div key={v} style={{width:12,height:12,borderRadius:1,background:heat(v)}}/>)}
                  <span style={{fontSize:8,color:C.muted}}>Peak</span>
                </div>
              </div>
            </div>

            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:10}}>Peak Window</div>
                <div className="mono-num" style={{fontSize:36,color:C.gold,lineHeight:1}}>{bestHour.day}</div>
                <div className="mono-num" style={{fontSize:24,color:C.white}}>{bestHour.hour}:00–{bestHour.hour+1}:00</div>
                <div style={{fontSize:10,color:C.muted,marginTop:6}}>highest engagement</div>
              </div>
              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:10}}>Best Days</div>
                <ResponsiveContainer width="100%" height={100}>
                  <BarChart data={DAYS.map(d=>({day:d,score:Math.round(HOURS.reduce((a,h)=>a+(data.heatmap?.[d]?.[h]||0),0)/24)}))}>
                    <XAxis dataKey="day" tick={{fill:C.white,fontSize:9}}/>
                    <Bar dataKey="score" radius={[2,2,0,0]}>
                      {DAYS.map((d,i)=>{ const s=Math.round(HOURS.reduce((a,h)=>a+(data.heatmap?.[d]?.[h]||0),0)/24); return <Cell key={i} fill={s>50?C.gold:s>40?"#8a6420":"#3a2a10"}/>; })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:14}}>Recommended Schedule</div>
              {[["Tue","6–9pm","Fight Preview / Reel"],["Thu","7–9pm","Breakdown / Highlight"],["Sat","1–4pm","Meme / Infographic"],["Sun","3–6pm","Weekly recap / Poll"]].map(([d,t,c])=>(
                <div key={d} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:`1px solid ${C.border}`}}>
                  <div>
                    <div style={{fontSize:13,color:C.white,marginBottom:2}}>{d}</div>
                    <div style={{fontSize:10,color:C.muted}}>{c}</div>
                  </div>
                  <div className="mono-num" style={{fontSize:16,color:C.gold}}>{t}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ GROWTH ══ */}
        {tab==="growth" && (
          <div className="fade">
            <div style={{display:"grid",gridTemplateColumns:"1fr",gap:12,marginBottom:12}}>
              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:14}}>Follower Trend</div>
                <ResponsiveContainer width="100%" height={170}>
                  <LineChart data={data.history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e"/>
                    <XAxis dataKey="date" tick={{fill:C.muted,fontSize:8}} interval={Math.max(1,Math.floor(data.history.length/5))}/>
                    <YAxis tick={{fill:C.muted,fontSize:8}} tickFormatter={v=>fmt(v)} width={40} domain={["auto","auto"]}/>
                    <Tooltip contentStyle={{background:C.card,border:`1px solid ${C.border}`,fontSize:11}} labelStyle={{color:C.gold}}/>
                    <Line type="monotone" dataKey="followers" stroke={C.gold} strokeWidth={2} dot={false}/>
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="card">
                <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:14}}>Daily Net Gain</div>
                <ResponsiveContainer width="100%" height={130}>
                  <BarChart data={data.history.slice(1).map((d,i)=>({date:d.date,gain:d.followers-(data.history[i]?.followers||d.followers)}))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e1e1e" vertical={false}/>
                    <XAxis dataKey="date" tick={{fill:C.muted,fontSize:8}} interval={Math.max(1,Math.floor(data.history.length/5))}/>
                    <YAxis tick={{fill:C.muted,fontSize:8}} width={35}/>
                    <Tooltip contentStyle={{background:C.card,border:`1px solid ${C.border}`,fontSize:11}}/>
                    <Bar dataKey="gain" radius={[2,2,0,0]}>
                      {data.history.slice(1).map((d,i)=>{
                        const g=d.followers-(data.history[i]?.followers||d.followers);
                        return <Cell key={i} fill={g>=0?C.green:C.red}/>;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card" style={{marginBottom:12}}>
              <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:16}}>Growth Projections</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                {[
                  {label:"30-Day Proj.",  val:fmt(Math.round((data.metrics?.followers||0)*(1+(data.metrics?.followersWoW||3)/100)**4.3)), sub:"at current rate"},
                  {label:"90-Day Proj.",  val:fmt(Math.round((data.metrics?.followers||0)*1.028**13)),                                     sub:"at 2.8% WoW"},
                  {label:"Daily Target",  val:Math.round((data.metrics?.followers||0)*0.03/30),                                             sub:"new followers/day"},
                  {label:"To 50k",        val:fmt(Math.max(0,50000-(data.metrics?.followers||0))),                                          sub:"followers to go"},
                ].map(p=>(
                  <div key={p.label} style={{textAlign:"center",padding:"12px 0",borderBottom:`1px solid ${C.border}`}}>
                    <div style={{fontSize:9,color:C.muted,letterSpacing:".1em",textTransform:"uppercase",marginBottom:6}}>{p.label}</div>
                    <div className="mono-num" style={{fontSize:32,color:C.gold,lineHeight:1}}>{p.val}</div>
                    <div style={{fontSize:9,color:C.muted,marginTop:4}}>{p.sub}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div style={{fontSize:9,color:C.muted,letterSpacing:".12em",textTransform:"uppercase",marginBottom:14}}>Monetisation Signals</div>
              {[
                {label:"Est. Collab Value",  val:`£${Math.round((data.metrics?.followers||0)/1000*22)}–${Math.round((data.metrics?.followers||0)/1000*40)}`, sub:"per sponsored post", color:C.gold},
                {label:"Audience Quality",   val:(data.metrics?.engRate||0)>4?"HIGH":(data.metrics?.engRate||0)>2?"MEDIUM":"LOW",                            sub:`${data.metrics?.engRate||0}% engagement rate`,  color:(data.metrics?.engRate||0)>4?C.green:(data.metrics?.engRate||0)>2?C.gold:C.red},
                {label:"Story CPM",          val:"£4.20",                                                                                                    sub:"est. per 1k story views", color:C.white},
              ].map(m=>(
                <div key={m.label} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:`1px solid ${C.border}`}}>
                  <div>
                    <div style={{fontSize:9,color:C.muted,letterSpacing:".1em",textTransform:"uppercase",marginBottom:3}}>{m.label}</div>
                    <div style={{fontSize:10,color:C.muted}}>{m.sub}</div>
                  </div>
                  <div className="mono-num" style={{fontSize:22,color:m.color}}>{m.val}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
