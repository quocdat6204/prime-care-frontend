import { useCallback, useEffect, useRef, useState } from 'react';
import { xrayService } from '../../services/xrayService';
import { getErrorMessage } from '../../utils/errorMessage';
import XrayViewer from './XrayViewer';
import { CountChips } from './XrayCanvas';
import { fmtDate, fromAnalysis } from './xrayAnnotations';
import './xray.css';

const shortLabel = (m) => (m.label || m.name).replace(/\s*\(.*\)\s*$/, '');

export default function AppointmentXrayTab({appointment, session, userId, visible, onCountChange, onDirtyChange}) {
  const [images,setImages]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState('');
  const [file,setFile]=useState(null),[preview,setPreview]=useState(''),[model,setModel]=useState('v4_lite'),[models,setModels]=useState([]),[busy,setBusy]=useState(false),[viewer,setViewer]=useState(null);
  const [message,setMessage]=useState(''),[dragOver,setDragOver]=useState(false);
  const localUrl=useRef(null),uploadInput=useRef(null),running=useRef(false);
  const patientId=appointment.patientId, appointmentId=appointment.id;
  const canUpload=session.doctorId!=null && String(session.doctorId)===String(userId) && appointment.status==='EXAMINING';
  const refresh=useCallback(async()=>{
    setLoading(true);setError('');
    try{const res=await xrayService.getPatientImages(patientId);setImages(res.data.result);onCountChange(res.data.result.filter(i=>String(i.appointmentId)===String(appointmentId)).length);}
    catch(e){setError(getErrorMessage(e,'Không tải được lịch sử phim'));}finally{setLoading(false);}
  },[patientId,appointmentId,onCountChange]);
  useEffect(()=>{refresh();},[refresh]);
  useEffect(()=>{xrayService.getModels().then(res=>{setModels(res.data.result.models);setModel(res.data.result.default_model);}).catch(()=>setModels([{name:'v4_lite',label:'Chính xác'},{name:'v3_fast',label:'Nhanh'}]));},[]);
  useEffect(()=>()=>{if(localUrl.current)URL.revokeObjectURL(localUrl.current);},[]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
  const selectFile=f=>{
    if(!f)return;
    if(!['image/png','image/jpeg'].includes(f.type) || f.size>10*1024*1024){setError('Chọn ảnh PNG/JPG không quá 10 MB');return;}
    setFile(f);setPreview(URL.createObjectURL(f));setError('');
  };
  const clearFile=()=>{setFile(null);setPreview('');if(uploadInput.current)uploadInput.current.value='';};
  const analyze=async()=>{
    if(!file || running.current)return;running.current=true;setBusy(true);setError('');setMessage('');onDirtyChange(true);
    try{const res=await xrayService.analyze(file,model),r=res.data.result;
      if(localUrl.current)URL.revokeObjectURL(localUrl.current);localUrl.current=URL.createObjectURL(file);
      setViewer({file,imageUrl:localUrl.current,imageWidth:r.image_width,imageHeight:r.image_height,annotations:fromAnalysis(r),analysisReceipt:r.analysis_receipt,model:r.model,canEdit:true,doctorNote:'',scoreThreshold:r.score_thr});
    }catch(e){setError(getErrorMessage(e,'Không phân tích được ảnh'));onDirtyChange(false);}finally{running.current=false;setBusy(false);}
  };
  const open=async(id)=>{if(running.current)return;running.current=true;setBusy(true);setError('');try{const res=await xrayService.getImageDetail(patientId,id);setViewer(res.data.result);}catch(e){setError(getErrorMessage(e,'Không mở được phim'));}finally{running.current=false;setBusy(false);}};

  const current=images.filter(i=>String(i.appointmentId)===String(appointmentId));
  const others=images.filter(i=>String(i.appointmentId)!==String(appointmentId));
  const renderList=(items, empty)=>items.length?<div className="xf-films">{items.map(i=>
    <article key={i.id} className="xf-film">
      <button className="xf-thumb" disabled={busy} onClick={()=>open(i.id)} title="Mở phim">
        {i.imageUrl?<img src={i.imageUrl} alt="" loading="lazy"/>:<span>X-quang</span>}
      </button>
      <div className="xf-film-body">
        <div className="xf-film-top"><strong>{fmtDate(i.capturedDate)}</strong><span className="xf-muted">{i.doctorName || 'Bác sĩ #'+i.doctorId}</span></div>
        <CountChips counts={i.counts}/>
        <p className={'xf-film-note'+(i.doctorNote?'':' xf-muted')}>{i.doctorNote || 'Chưa có nhận xét'}</p>
        <div className="xf-film-foot"><span className="xf-muted">#{i.id.slice(0,8)} · {i.model}</span><button className="xf-btn xf-btn-sm" disabled={busy} onClick={()=>open(i.id)}>Xem</button></div>
      </div>
    </article>)}</div>:<p className="xf-empty">{empty}</p>;

  return <div style={{display:visible?'block':'none'}} className="xf-tab">
    {error && <div role="alert" className="xf-alert xf-alert-error"><span>{error}</span><button className="xf-btn xf-btn-sm" disabled={loading} onClick={refresh}>Tải lại</button></div>}
    {message && <div role="status" className="xf-alert xf-alert-ok">{message}</div>}

    {canUpload && <section className="xf-card xf-upload">
      <div className="xf-card-head"><h4>Phân tích phim mới</h4><span className="xf-muted">Ngày chụp: {fmtDate(session.examDate)}</span></div>
      <label className={'xf-drop'+(dragOver?' is-over':'')+(file?' has-file':'')}
        onDragOver={e=>{e.preventDefault();setDragOver(true);}} onDragLeave={()=>setDragOver(false)}
        onDrop={e=>{e.preventDefault();setDragOver(false);if(!busy)selectFile(e.dataTransfer.files[0]);}}>
        <input ref={uploadInput} type="file" accept="image/jpeg,image/png" disabled={busy} hidden onChange={e=>selectFile(e.target.files[0])}/>
        {preview?<img src={preview} alt="Phim đã chọn"/>:<span className="xf-drop-icon">⬆</span>}
        <span className="xf-drop-text">{file?file.name:'Kéo thả phim vào đây hoặc bấm để chọn'}</span>
        <small className="xf-muted">Phim toàn cảnh · PNG/JPG · tối đa 10 MB</small>
      </label>
      <div className="xf-row">
        <div className="xf-seg" role="radiogroup" aria-label="Mô hình">{models.map(m=>
          <button key={m.name} type="button" role="radio" aria-checked={model===m.name} className={model===m.name?'active':''}
            disabled={busy || m.loaded===false} onClick={()=>setModel(m.name)} title={m.description || m.name}>{shortLabel(m)}</button>)}</div>
        {file && <button type="button" className="xf-btn" disabled={busy} onClick={clearFile}>Bỏ chọn</button>}
        <button type="button" className="xf-btn xf-btn-primary" disabled={!file || busy} onClick={analyze}>{busy?'Đang phân tích…':'Phân tích'}</button>
      </div>
      <p className="xf-hint">Ảnh và kết quả chỉ được lưu khi bạn bấm Lưu trên màn hình kết quả.</p>
    </section>}

    {loading?<p className="xf-empty">Đang tải phim…</p>:<>
      <h4 className="xf-section-title">Phim của lần khám này <span className="xf-count">{current.length}</span></h4>
      {renderList(current, canUpload?'Chưa có phim. Tải phim ở khung phía trên.':'Lần khám này chưa có phim.')}
      <h4 className="xf-section-title">Lịch sử phim của bệnh nhân <span className="xf-count">{others.length}</span></h4>
      {renderList(others, 'Bệnh nhân chưa có phim ở các lần khám trước.')}
    </>}

    {viewer && <XrayViewer initial={viewer} patientId={patientId} appointmentId={appointmentId} examDate={session.examDate} history={images} onDirtyChange={onDirtyChange} onClose={()=>{setViewer(null);onDirtyChange(false);}} onSaved={()=>{setMessage('Đã lưu phim thành công.');clearFile();refresh();}}/>}
  </div>;
}
