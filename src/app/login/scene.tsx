import "./login.css";

/* The sky and the street are decoration, and they are a lot of markup — so
   they stay in a server component. The card that needs state lives next door
   in form.tsx, and the shell passes these through as slots. */

const TICKER = [
  "GENERAL CARGO", "STEEL & REBAR", "AGGREGATES", "FOODSTUFF",
  "REEFER", "PROJECT CARGO", "CROSS-BORDER", "PORT DRAYAGE",
] as const;

export function Sky() {
  return (
      <div className="lg-sky" aria-hidden="true">
        <svg className="lg-stars" viewBox="0 0 1600 560" preserveAspectRatio="xMidYMin slice">
          <circle cx="60" cy="40" r="1.4" /><circle cx="140" cy="110" r="1" /><circle cx="300" cy="150" r="1.1" /><circle cx="360" cy="30" r="1.2" />
          <circle cx="520" cy="50" r="1" /><circle cx="590" cy="140" r="1.3" /><circle cx="660" cy="20" r="1.1" /><circle cx="800" cy="45" r="1" />
          <circle cx="870" cy="120" r="1.2" /><circle cx="1010" cy="90" r="1" /><circle cx="1150" cy="130" r="1.1" /><circle cx="1220" cy="35" r="1.3" />
          <circle cx="1290" cy="100" r="1" /><circle cx="1440" cy="140" r="1.1" /><circle cx="1510" cy="40" r="1.3" /><circle cx="1570" cy="110" r="1" />
          <circle cx="90" cy="200" r="1.1" /><circle cx="250" cy="240" r="1.3" /><circle cx="400" cy="210" r="1" /><circle cx="560" cy="260" r="1.2" />
          <circle cx="1040" cy="230" r="1.1" /><circle cx="1190" cy="270" r="1.3" /><circle cx="1330" cy="210" r="1" /><circle cx="1480" cy="250" r="1.2" />
          <circle cx="180" cy="320" r="1" /><circle cx="1420" cy="330" r="1.1" /><circle cx="40" cy="300" r="1.3" /><circle cx="1560" cy="300" r="1.1" />
          <g className="tw">
            <circle cx="210" cy="60" r="1.7" /><circle cx="430" cy="95" r="1.6" /><circle cx="720" cy="80" r="1.7" /><circle cx="940" cy="25" r="1.5" />
            <circle cx="1080" cy="55" r="1.6" /><circle cx="1360" cy="60" r="1.8" /><circle cx="330" cy="380" r="1.4" /><circle cx="1260" cy="390" r="1.4" />
          </g>
        </svg>
        <div className="lg-moon"></div>
        <div className="lg-sun"></div>
        <div className="lg-cloud-lane c-a"><svg viewBox="0 0 120 50"><path d="M18 46C6 46 4 30 16 28 16 16 32 10 40 20 46 6 70 6 74 22 82 16 98 20 96 32 108 32 110 46 98 46Z" /></svg></div>
        <div className="lg-cloud-lane c-b"><svg viewBox="0 0 120 50"><path d="M18 46C6 46 4 30 16 28 16 16 32 10 40 20 46 6 70 6 74 22 82 16 98 20 96 32 108 32 110 46 98 46Z" /></svg></div>
        <div className="lg-cloud-lane c-c"><svg viewBox="0 0 120 50"><path d="M18 46C6 46 4 30 16 28 16 16 32 10 40 20 46 6 70 6 74 22 82 16 98 20 96 32 108 32 110 46 98 46Z" /></svg></div>
        <div className="lg-cloud-lane c-d"><svg viewBox="0 0 120 50"><path d="M18 46C6 46 4 30 16 28 16 16 32 10 40 20 46 6 70 6 74 22 82 16 98 20 96 32 108 32 110 46 98 46Z" /></svg></div>
        <div className="lg-cloud-lane c-e"><svg viewBox="0 0 120 50"><path d="M18 46C6 46 4 30 16 28 16 16 32 10 40 20 46 6 70 6 74 22 82 16 98 20 96 32 108 32 110 46 98 46Z" /></svg></div>
        <div className="lg-plane-lane">
          <svg className="lg-plane" viewBox="0 0 80 30">
            <path d="M40 12 32 6h4l12 6Z" opacity=".7" />
            <path d="M6 15.5C6 13 9 12 14 12h46c8 0 14 1.6 17 3.5-3 1.9-9 3.5-17 3.5H14c-5 0-8-1-8-3.5Z" />
            <path d="M8 12.5 4 3h6.5l9.5 9.5Z" />
            <path d="M36 16 25 27h6.5L50 16Z" />
            <circle className="blink" cx="30" cy="25.5" r="1.8" />
          </svg>
        </div>
      </div>
  );
}

export function Scene() {
  return (
      <div className="lg-scene" id="lg-scene" aria-hidden="true">
        <svg width="0" height="0" style={{position: "absolute"}} focusable="false">
          <defs>
            <pattern id="lg-fw" width="14" height="16" patternUnits="userSpaceOnUse"><rect className="fw" x="4" y="5" width="4" height="5" rx=".5" /></pattern>
            <pattern id="lg-cw" width="12" height="18" patternUnits="userSpaceOnUse"><rect className="cw" x="3" y="5" width="3" height="6" /></pattern>
            <linearGradient id="lg-beam-g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#FFF4C7" stopOpacity=".85" /><stop offset="1" stopColor="#FFF4C7" stopOpacity="0" /></linearGradient>
          </defs>
        </svg>

        {/* tall distant city */}
        <div className="lg-city">
          <svg viewBox="0 0 1600 480" preserveAspectRatio="xMidYMax slice">
            <path className="ct" d="M0 480V300H70V480ZM60 480V220H110V480ZM84 220V188h2V220ZM118 480V262H198V480ZM190 480V156H234V480ZM190 156 212 118 234 156ZM240 480V242H330V480ZM322 480V182H378V480ZM384 480V292H454V480ZM446 480V122H494V480ZM469 122V80h2V122ZM500 480V232H586V480ZM580 480V300H640V480ZM646 480V202H716V480ZM720 480V262H770V480ZM776 480V172H856V480ZM860 480V242H916V480ZM920 480V180H994V480ZM938 180V140H976V180ZM1000 480V282H1060V480ZM1066 480V212H1156V480ZM1150 480V132H1198V480ZM1173 132V96h2V132ZM1204 480V252H1280V480ZM1286 480V192H1344V480ZM1350 480V272H1434V480ZM1440 480V162H1490V480ZM1440 162 1465 124 1490 162ZM1496 480V232H1566V480ZM1560 480V292H1600V480Z" />
            <path fill="url(#lg-cw)" d="M0 480V300H70V480ZM60 480V220H110V480ZM118 480V262H198V480ZM190 480V156H234V480ZM240 480V242H330V480ZM322 480V182H378V480ZM384 480V292H454V480ZM446 480V122H494V480ZM500 480V232H586V480ZM580 480V300H640V480ZM646 480V202H716V480ZM720 480V262H770V480ZM776 480V172H856V480ZM860 480V242H916V480ZM920 480V180H994V480ZM1000 480V282H1060V480ZM1066 480V212H1156V480ZM1150 480V132H1198V480ZM1204 480V252H1280V480ZM1286 480V192H1344V480ZM1350 480V272H1434V480ZM1440 480V162H1490V480ZM1496 480V232H1566V480ZM1560 480V292H1600V480Z" />
            <circle className="blink" cx="470" cy="78" r="3" /><circle className="blink blink-2" cx="1174" cy="94" r="3" />
          </svg>
        </div>

        <div className="lg-ticker">
          <div className="lg-tk-track">
            <div className="lg-tk-group">
              {TICKER.map((t) => (
                <span className="lg-tk-item" key={t}>{t}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="lg-skyline">
          {/* mid layer */}
          <svg className="lg-farsvg" viewBox="0 0 1600 220" preserveAspectRatio="xMidYMax slice">
            <path className="fr" d="M0 220V120H48V96H92V140H130V70H176V110H214V52H250V86H300V130H346V100H396V60H430V36H446V60H480V118H528V88H580V140H620V76H672V104H712V128H760V64H800V96H850V120H896V44H936V84H984V132H1030V92H1080V112H1124V70H1166V120H1214V98H1262V58H1300V136H1346V104H1390V80H1440V124H1488V92H1540V116H1600V220Z" />
            <path fill="url(#lg-fw)" d="M0 220V120H48V96H92V140H130V70H176V110H214V52H250V86H300V130H346V100H396V60H430V36H446V60H480V118H528V88H580V140H620V76H672V104H712V128H760V64H800V96H850V120H896V44H936V84H984V132H1030V92H1080V112H1124V70H1166V120H1214V98H1262V58H1300V136H1346V104H1390V80H1440V124H1488V92H1540V116H1600V220Z" />
            <path className="fr" d="M437 36V14h2v22ZM915 44V24h2v20Z" />
          </svg>

          {/* near layer: labelled buildings (static) */}
          <div className="lg-near">
            {/* WAREHOUSE */}
            <svg className="lg-bld" viewBox="0 0 300 200" width="300" height="200" preserveAspectRatio="xMidYMax meet">
              <rect className="rf" x="112" y="60" width="3" height="12" /><rect className="rf" x="185" y="60" width="3" height="12" />
              <rect className="sg" x="96" y="40" width="108" height="22" rx="4" /><text className="st" x="150" y="55.5">WAREHOUSE</text>
              <path className="rf" d="M16 70H284L296 88H4Z" />
              <rect className="w1" x="10" y="88" width="280" height="112" />
              <rect className="wn" x="26" y="99" width="30" height="13" rx="2" /><rect className="wo" x="70" y="99" width="30" height="13" rx="2" /><rect className="wn" x="114" y="99" width="30" height="13" rx="2" /><rect className="wn" x="158" y="99" width="30" height="13" rx="2" /><rect className="wo" x="202" y="99" width="30" height="13" rx="2" /><rect className="wn" x="246" y="99" width="30" height="13" rx="2" />
              <rect className="tr" x="24" y="124" width="72" height="6" rx="1" /><rect className="tr" x="114" y="124" width="72" height="6" rx="1" /><rect className="tr" x="204" y="124" width="72" height="6" rx="1" />
              <rect className="dr" x="30" y="132" width="60" height="68" /><rect className="dr" x="120" y="132" width="60" height="68" /><rect className="dr" x="210" y="132" width="60" height="68" />
              <path className="dls" d="M30 143h60M120 143h60M210 143h60M30 155h60M120 155h60M210 155h60M30 167h60M120 167h60M210 167h60M30 179h60M120 179h60M210 179h60M30 191h60M120 191h60M210 191h60" />
            </svg>
            {/* tree */}
            <svg className="lg-bld hide-md" viewBox="0 0 44 200" width="44" height="200" preserveAspectRatio="xMidYMax meet"><rect className="trunk" x="20" y="160" width="4" height="40" /><circle className="tree" cx="22" cy="150" r="17" /><circle className="tree" cx="22" cy="134" r="12" /></svg>
            {/* PORT */}
            <svg className="lg-bld" viewBox="0 0 320 200" width="320" height="200" preserveAspectRatio="xMidYMax meet">
              <path className="crt" d="M241 30 104 49M241 30l65 19" />
              <rect className="cr" x="237" y="26" width="8" height="24" rx="1" />
              <rect className="cr" x="96" y="48" width="216" height="9" rx="1" />
              <path className="crs" d="M198 182 212 57M262 182 248 57M204 124h52M209 86l44 64M251 86l-44 64" />
              <rect className="w3" x="244" y="58" width="20" height="16" rx="2" /><rect className="wn" x="248" y="61" width="12" height="7" rx="1" />
              <rect className="rf" x="126" y="57" width="22" height="6" />
              <path className="cbl" d="M132 63v36M142 63v36" />
              <rect className="rf" x="116" y="99" width="42" height="4" />
              <rect className="c2" x="115" y="103" width="44" height="19" rx="1" />
              <rect className="c1" x="8" y="162" width="44" height="20" rx="1" /><rect className="c3" x="54" y="162" width="44" height="20" rx="1" /><rect className="c4" x="100" y="162" width="44" height="20" rx="1" /><rect className="c1" x="146" y="162" width="44" height="20" rx="1" />
              <rect className="c3" x="20" y="141" width="44" height="20" rx="1" /><rect className="c2" x="66" y="141" width="44" height="20" rx="1" />
              <rect className="c4" x="40" y="120" width="44" height="20" rx="1" />
              <path className="rib" d="M16 165v14M24 165v14M32 165v14M40 165v14M62 165v14M70 165v14M78 165v14M86 165v14M108 165v14M116 165v14M124 165v14M132 165v14M154 165v14M162 165v14M170 165v14M178 165v14M28 144v14M36 144v14M44 144v14M52 144v14M74 144v14M82 144v14M90 144v14M98 144v14M48 123v14M56 123v14M64 123v14M72 123v14M123 106v13M131 106v13M139 106v13M147 106v13" />
              <rect className="w3" x="0" y="182" width="320" height="18" /><rect className="tr" x="0" y="182" width="320" height="3" />
              <circle className="blink" cx="241" cy="24" r="3.5" /><circle className="blink blink-2" cx="100" cy="46" r="3" />
              <rect className="rf" x="289" y="152" width="3" height="30" />
              <rect className="sg" x="266" y="132" width="50" height="22" rx="4" /><text className="st" x="291" y="147.5">PORT</text>
            </svg>
            {/* FACTORY */}
            <svg className="lg-bld hide-md" viewBox="0 0 280 200" width="280" height="200" preserveAspectRatio="xMidYMax meet">
              <g className="smoke"><circle cx="252" cy="24" r="7" /><circle cx="252" cy="24" r="7" /><circle cx="252" cy="24" r="7" /></g>
              <rect className="w3" x="243" y="30" width="18" height="170" />
              <rect className="tr" x="240" y="28" width="24" height="6" rx="1" /><rect className="tr" x="243" y="50" width="18" height="4" />
              <rect className="rf" x="62" y="62" width="3" height="21" /><rect className="rf" x="150" y="62" width="3" height="19" />
              <rect className="sg" x="56" y="42" width="104" height="22" rx="4" /><text className="st" x="108" y="57.5">FACTORY</text>
              <path className="rf" d="M10 104V80L56 104V80L102 104V80L148 104V80L194 104V80L234 104Z" />
              <rect className="w2" x="10" y="104" width="224" height="96" />
              <rect className="wn" x="22" y="116" width="30" height="18" rx="2" /><rect className="wn" x="64" y="116" width="30" height="18" rx="2" /><rect className="wo" x="106" y="116" width="30" height="18" rx="2" /><rect className="wn" x="148" y="116" width="30" height="18" rx="2" /><rect className="wn" x="190" y="116" width="30" height="18" rx="2" />
              <rect className="wo" x="22" y="144" width="30" height="18" rx="2" /><rect className="wn" x="64" y="144" width="30" height="18" rx="2" /><rect className="wn" x="148" y="144" width="30" height="18" rx="2" /><rect className="wo" x="190" y="144" width="30" height="18" rx="2" />
              <rect className="dr" x="102" y="160" width="38" height="40" />
              <path className="dls" d="M102 170h38M102 180h38M102 190h38" />
            </svg>
            {/* DISTRIBUTION HUB */}
            <svg className="lg-bld hide-sm" viewBox="0 0 250 200" width="250" height="200" preserveAspectRatio="xMidYMax meet">
              <rect className="rf" x="74" y="46" width="3" height="10" /><rect className="rf" x="173" y="46" width="3" height="10" />
              <rect className="sg" x="42" y="26" width="166" height="22" rx="4" /><text className="st" x="125" y="41.5">DISTRIBUTION HUB</text>
              <rect className="rf" x="6" y="54" width="238" height="8" rx="1" />
              <rect className="w1" x="10" y="62" width="230" height="138" />
              <rect className="wo" x="22" y="74" width="206" height="32" rx="2" />
              <rect className="wn" x="24" y="76" width="32" height="28" /><rect className="wn" x="92" y="76" width="32" height="28" /><rect className="wn" x="126" y="76" width="32" height="28" /><rect className="wn" x="194" y="76" width="32" height="28" />
              <rect className="wn" x="22" y="116" width="24" height="16" rx="2" /><rect className="wo" x="52" y="116" width="24" height="16" rx="2" /><rect className="wn" x="82" y="116" width="24" height="16" rx="2" /><rect className="wo" x="112" y="116" width="24" height="16" rx="2" /><rect className="wn" x="142" y="116" width="24" height="16" rx="2" /><rect className="wn" x="172" y="116" width="24" height="16" rx="2" /><rect className="wo" x="202" y="116" width="24" height="16" rx="2" />
              <rect className="tr" x="14" y="146" width="222" height="6" rx="1" />
              <rect className="dr" x="22" y="154" width="40" height="46" /><rect className="dr" x="78" y="154" width="40" height="46" /><rect className="dr" x="134" y="154" width="40" height="46" /><rect className="dr" x="190" y="154" width="40" height="46" />
              <path className="dls" d="M22 165h40M78 165h40M134 165h40M190 165h40M22 176h40M78 176h40M134 176h40M190 176h40M22 187h40M78 187h40M134 187h40M190 187h40" />
            </svg>
            {/* tree */}
            <svg className="lg-bld hide-md" viewBox="0 0 44 200" width="44" height="200" preserveAspectRatio="xMidYMax meet"><rect className="trunk" x="20" y="160" width="4" height="40" /><circle className="tree" cx="22" cy="150" r="17" /><circle className="tree" cx="22" cy="134" r="12" /></svg>
            {/* RETAIL STORE */}
            <svg className="lg-bld hide-md" viewBox="0 0 210 200" width="210" height="200" preserveAspectRatio="xMidYMax meet">
              <rect className="rf" x="64" y="62" width="3" height="22" /><rect className="rf" x="143" y="62" width="3" height="22" />
              <rect className="sg" x="43" y="42" width="124" height="22" rx="4" /><text className="st" x="105" y="57.5">RETAIL STORE</text>
              <rect className="rf" x="6" y="84" width="198" height="8" rx="1" />
              <rect className="w2" x="10" y="92" width="190" height="108" />
              <rect className="wn" x="24" y="100" width="40" height="14" rx="2" /><rect className="wo" x="85" y="100" width="40" height="14" rx="2" /><rect className="wn" x="146" y="100" width="40" height="14" rx="2" />
              <rect className="aw1" x="17" y="120" width="22" height="18" /><rect className="aw2" x="39" y="120" width="22" height="18" /><rect className="aw1" x="61" y="120" width="22" height="18" /><rect className="aw2" x="83" y="120" width="22" height="18" /><rect className="aw1" x="105" y="120" width="22" height="18" /><rect className="aw2" x="127" y="120" width="22" height="18" /><rect className="aw1" x="149" y="120" width="22" height="18" /><rect className="aw2" x="171" y="120" width="22" height="18" />
              <rect className="rf" x="17" y="138" width="176" height="3" opacity=".6" />
              <rect className="wn" x="22" y="148" width="62" height="40" rx="2" /><rect className="dr" x="92" y="150" width="26" height="50" rx="1" /><rect className="wn" x="126" y="148" width="62" height="40" rx="2" />
              <rect className="tr" x="18" y="188" width="70" height="4" /><rect className="tr" x="122" y="188" width="70" height="4" />
            </svg>
            {/* AIRPORT CARGO */}
            <svg className="lg-bld hide-md" viewBox="0 0 320 200" width="320" height="200" preserveAspectRatio="xMidYMax meet">
              <rect className="rf" x="272" y="20" width="2" height="26" /><circle className="blink blink-3" cx="273" cy="18" r="3.5" />
              <rect className="rf" x="246" y="44" width="54" height="9" rx="2" />
              <path className="wn" d="M248 53h50l-6 20h-38Z" />
              <rect className="w1" x="262" y="73" width="22" height="127" />
              <rect className="wo" x="267" y="92" width="12" height="5" rx="1" /><rect className="wo" x="267" y="112" width="12" height="5" rx="1" /><rect className="wo" x="267" y="132" width="12" height="5" rx="1" />
              <path className="w3" d="M14 200V124Q130 72 246 124V200Z" />
              <path className="trs" d="M14 124Q130 72 246 124" />
              <rect className="dr" x="44" y="146" width="172" height="54" />
              <path className="dls" d="M65.5 146V200M87 146V200M108.5 146V200M130 146V200M151.5 146V200M173 146V200M194.5 146V200" />
              <rect className="sg" x="65" y="114" width="130" height="22" rx="4" /><text className="st" x="130" y="129.5">AIRPORT CARGO</text>
            </svg>
            {/* COLD STORAGE */}
            <svg className="lg-bld" viewBox="0 0 240 200" width="240" height="200" preserveAspectRatio="xMidYMax meet">
              <rect className="tr" x="178" y="50" width="32" height="14" rx="2" />
              <rect className="rf" x="60" y="56" width="3" height="8" /><rect className="rf" x="137" y="56" width="3" height="8" />
              <rect className="sg" x="38" y="36" width="124" height="22" rx="4" /><text className="st" x="100" y="51.5">COLD STORAGE</text>
              <rect className="rf" x="6" y="64" width="228" height="8" rx="1" />
              <rect className="cd" x="10" y="72" width="220" height="128" />
              <path className="pnl" d="M30 72v128M50 72v128M70 72v128M90 72v128M150 72v128M170 72v128M190 72v128M210 72v128" />
              <circle className="w1" cx="120" cy="112" r="24" />
              <path className="snow" d="M120 97v30M107 104.5l26 15M107 119.5l26-15M114 99l6 5 6-5M114 125l6-5 6 5" />
              <rect className="tr" x="24" y="150" width="68" height="6" rx="1" /><rect className="tr" x="148" y="150" width="68" height="6" rx="1" />
              <rect className="dr" x="30" y="158" width="56" height="42" /><rect className="dr" x="154" y="158" width="56" height="42" />
              <path className="dls" d="M30 168h56M154 168h56M30 178h56M154 178h56M30 188h56M154 188h56" />
            </svg>
          </div>
        </div>

        <div className="lg-walk"></div>
        <div className="lg-road"><div className="lg-dashes"></div></div>

        {/* Truck */}
        <div className="lg-lane">
          <div className="lg-drive" id="lg-drive">
            <div className="lg-boost">
              <svg className="lg-truck" viewBox="0 0 420 112" width="420" height="112">
                <ellipse className="lg-shadow" cx="160" cy="107" rx="158" ry="4.5" />
                <g className="lg-body">
                  <path className="lg-beam" d="M306 75 420 58v44L306 82Z" fill="url(#lg-beam-g)" />
                  <g><circle className="lg-puff" cx="212" cy="8" r="6" /><circle className="lg-puff" cx="212" cy="8" r="6" /><circle className="lg-puff" cx="212" cy="8" r="6" /></g>
                  <path className="t-tr" d="M9 12h190q5 0 5 5v65H4V17q0-5 5-5Z" />
                  <rect className="t-tr2" x="4" y="72" width="200" height="10" />
                  <rect className="t-hi" x="9" y="12" width="190" height="3" />
                  <rect className="t-seam" x="12" y="20" width="2" height="48" />
                  <rect className="t-navy" x="38" y="31" width="28" height="28" rx="7" />
                  <g transform="translate(40 33)" fill="none" stroke="#FFB300" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d="M12 2.8 20.2 7.3v9.4L12 21.2 3.8 16.7V7.3Z" /><path d="M3.8 7.3 12 11.8l8.2-4.5M12 11.8v9.4" /></g>
                  <text className="t-logo" x="76" y="49" >WAYBILL</text>
                  <text className="t-logo-sub" x="77" y="62">FREIGHT OPS</text>
                  <rect className="t-ch" x="6" y="82" width="300" height="7" rx="2" />
                  <path className="t-ch" d="M26 88q0-16 16-16h34q16 0 16 16Z" />
                  <rect className="t-chr" x="209" y="10" width="6" height="64" rx="2" />
                  <path className="t-cab" d="M218 88V30q0-6 6-6h48q7 0 11 5l18 26q5 6 5 12v17q0 4-4 4Z" />
                  <path className="t-tr" d="M218 66h88v8h-88Z" />
                  <rect className="t-gl" x="228" y="32" width="26" height="22" rx="3" />
                  <path className="t-gl" d="M262 32h16q3 0 5 3l13 20h-34Z" />
                  <path className="t-glh" d="M267 34h6l-5 19h-5Z" />
                  <path className="t-seam2" d="M258 30v54" />
                  <rect className="t-ch" x="246" y="59" width="8" height="2.5" rx="1" />
                  <rect className="t-ch" x="297" y="34" width="3" height="16" rx="1.5" />
                  <circle className="t-glow lg-glow" cx="305" cy="78.5" r="9" opacity=".35" />
                  <rect className="t-hl" x="300" y="76" width="7" height="5" rx="1.5" />
                  <rect className="t-ch" x="298" y="83" width="12" height="7" rx="2" />
                  <path className="t-ch" d="M218 88a18 18 0 0 1 36 0ZM266 88a18 18 0 0 1 36 0Z" />
                </g>
                <g className="lg-wheel"><circle className="w-tire" cx="44" cy="93" r="13" /><circle className="w-rim" cx="44" cy="93" r="6.5" /><path className="w-spk" d="M44 87.5v11M38.5 93h11" /><circle className="w-hub" cx="44" cy="93" r="2" /></g>
                <g className="lg-wheel"><circle className="w-tire" cx="74" cy="93" r="13" /><circle className="w-rim" cx="74" cy="93" r="6.5" /><path className="w-spk" d="M74 87.5v11M68.5 93h11" /><circle className="w-hub" cx="74" cy="93" r="2" /></g>
                <g className="lg-wheel"><circle className="w-tire" cx="236" cy="93" r="13" /><circle className="w-rim" cx="236" cy="93" r="6.5" /><path className="w-spk" d="M236 87.5v11M230.5 93h11" /><circle className="w-hub" cx="236" cy="93" r="2" /></g>
                <g className="lg-wheel"><circle className="w-tire" cx="284" cy="93" r="13" /><circle className="w-rim" cx="284" cy="93" r="6.5" /><path className="w-spk" d="M284 87.5v11M278.5 93h11" /><circle className="w-hub" cx="284" cy="93" r="2" /></g>
              </svg>
            </div>
          </div>
        </div>
      </div>
  );
}
