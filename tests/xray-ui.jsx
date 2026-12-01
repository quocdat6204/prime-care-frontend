import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import AppointmentXrayTab from '../src/components/xray/AppointmentXrayTab';
function Harness(){const [count,setCount]=useState(0),[dirty,setDirty]=useState(false);return <><p>Phim: {count} · Chưa lưu: {String(dirty)}</p><AppointmentXrayTab appointment={{id:123,patientId:45,status:'EXAMINING'}} session={{doctorId:1,examDate:'2026-11-30'}} userId={1} visible onCountChange={setCount} onDirtyChange={setDirty}/></>;}
createRoot(document.getElementById('root')).render(<Harness/>);
