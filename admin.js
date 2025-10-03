import React, {useState} from 'react';
export default function Admin(){
  const [msg,setMsg] = useState('');
  const check = async ()=> {
    const res = await fetch('/api/health').catch(e=>null);
    setMsg(res? 'API reachable (via proxy)' : 'No API');
  };
  return (<div style={{fontFamily:'Arial',padding:40}}>
    <h1>Admin Page (Placeholder)</h1>
    <button onClick={check}>Check API</button>
    <div>{msg}</div>
  </div>);
}
