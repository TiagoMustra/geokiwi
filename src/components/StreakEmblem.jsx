const colors = ['#e5af68','#b4ed64','#9ae975','#70dfb4','#ffcb54','#ffd04e'];

function Leaf({ flip=false }) {
  return <g transform={flip?'translate(40 0) scale(-1 1)':undefined}>
    <path fill="#28785c" d="M3 23h6v2h3v2h2v3h2v4h-6v-2H7v-2H5v-3H3z"/>
    <path fill="#77d870" d="M3 22h6v2h3v2h2v4h-4v-2H7v-2H4z"/>
    <path fill="#dcff90" d="M4 23h4v1H4zM8 24h2v2H8zM10 26h2v2h-2z"/>
  </g>;
}

function Fruit({ step }) {
  const yellow = step >= 4;
  return <>
    <path fill={yellow?'#aa5919':'#834422'} d="M15 10h10v2h3v2h2v3h2v9h-2v3h-3v2h-3v2h-9v-2h-3v-2h-2v-3H8v-9h2v-3h2v-2h3z"/>
    <path fill={yellow?'#ff9e1d':'#d18b42'} d="M15 9h10v2h3v2h2v3h2v7h-2v3h-2v2h-3v2H15v-2h-3v-2h-2v-3H8v-7h2v-3h2v-2h3z"/>
    <path fill="currentColor" d="M15 11h10v2h3v3h2v7h-2v3h-3v2H15v-2h-3v-3h-2v-7h2v-3h3z"/>
    <path fill={yellow?'#fff08a':'#dfff84'} d="M14 15h3v2h2v-4h2v4h2v-2h3v2h-2v2h4v2h-4v2h2v2h-3v-2h-2v3h-2v-3h-2v2h-3v-2h2v-2h-4v-2h4v-2h-2z"/>
    <path fill="#fffad0" d="M18 17h4v1h1v4h-1v1h-4v-1h-1v-4h1zM15 11h6v1h-6v2h-2v2h-1v-3h3z"/>
    <path fill="#483218" d="M19 13h2v2h-2zM15 15h2v2h-2zM23 15h2v2h-2zM13 19h2v2h-2zM25 19h2v2h-2zM15 23h2v2h-2zM23 23h2v2h-2zM19 25h2v2h-2z"/>
  </>;
}

export default function StreakEmblem({ step, size }) {
  return <svg className="kiwi-rank-badge" aria-hidden="true" width={size} height={size}
    viewBox="0 0 40 40" shapeRendering="crispEdges" style={{color:colors[step]}}>
    {step < 2 ? <>
      <path fill="#955329" d="M15 32v-8h2v-6h2v-5h2V9h5v6h-2v5h-2v6h-2v6z"/>
      <path fill="#ffc375" d="M15 30v-6h2v-6h2v-5h2V9h4v2h-2v4h-2v5h-2v6h-2v4z"/>
      <path fill="#fff1b3" d="M21 9h5v2h-5zM10 18h2v2h-2zM26 26h2v2h-2z"/>
      {step===1 && <g transform="translate(39 -18) scale(-1 1)"><Leaf/></g>}
    </> : <>
      <Fruit step={step}/>
      {step>=3 && <><Leaf/><Leaf flip/></>}
      {step===4 && <path fill="#fff28a" d="M19 0h2v3h3v2h-2v3h-2V7h-1v1h-2V5h-2V3h4z"/>}
      {step===5 && <>
        <path fill="#ffb628" d="M12 2h2v1h2v1h2V2h1V0h2v2h1v2h2V3h2V2h2v4h-2v2H14V6h-2zM6 29h5v2h4v2h3v2h-6v-2H8zM34 29h-5v2h-4v2h-3v2h6v-2h4z"/>
        <path fill="#fff5a8" d="M14 6h12v1H14zM5 11h1v2h2v1H6v2H5v-2H3v-1h2zM34 15h1v2h2v1h-2v2h-1v-2h-2v-1h2z"/>
        <path fill="#ff6441" d="M19 3h2v2h-2z"/>
      </>}
    </>}
    <path fill="currentColor" d="M18 35h4v2h-4zM14 36h2v1h-2zM24 36h2v1h-2z"/>
  </svg>;
}
