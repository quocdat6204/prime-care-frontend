import { useCallback, useEffect, useMemo, useState } from 'react';
import { Users, Search, Phone, Mail, MapPin, CalendarDays, FileText, RefreshCw } from 'lucide-react';
import { clinicService } from '../../services/clinicService';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../utils/errorMessage';
import AppointmentDetailModal from '../admin/AppointmentDetailModal';

// Bác sĩ chỉ thấy bệnh nhân và các lần khám với chính mình.
// Không cần API mới: lấy các ca của bác sĩ (/clinic/sessions/my), rồi bệnh nhân từng ca (/clinic/sessions/{id}/appointments)
// - API này với bác sĩ chỉ trả lịch đã xác nhận / đang khám / đã khám, kèm thông tin bệnh nhân.

const STATUS = {
  CONFIRMED: { label: 'Đã xác nhận', bg: '#eff6ff', color: '#1d4ed8' },
  EXAMINING: { label: 'Đang khám', bg: '#fef3c7', color: '#92400e' },
  COMPLETED: { label: 'Hoàn thành', bg: '#f0fdf4', color: '#166534' },
};
const SHIFT = { MORNING: 'Ca sáng', AFTERNOON: 'Ca chiều' };
const GENDER = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' };
const fmtDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const norm = (s) => (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const visitKey = (v) => `${v.session.examDate || ''}|${v.session.shift === 'AFTERNOON' ? 1 : 0}`;

const PAGE_CSS = `
.dp-layout { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 18px; align-items: start; }
@media (max-width: 960px) { .dp-layout { grid-template-columns: 1fr; } }
.dp-item { display: flex; gap: 12px; align-items: center; width: 100%; padding: 10px 12px; border: 0; border-radius: 10px; background: transparent; text-align: left; cursor: pointer; }
.dp-item:hover { background: #f1f5f9; }
.dp-item.active { background: #eff6ff; box-shadow: inset 3px 0 0 var(--doctor-accent); }
.dp-visit { padding: 14px 16px; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; }
.dp-visit + .dp-visit { margin-top: 10px; }
`;

function Avatar({ name, src, size = 40 }) {
  if (src) return <img src={src} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />;
  return <div style={{ width: size, height: size, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: '#dbeafe', color: '#1d4ed8', fontWeight: 800, fontSize: size >= 48 ? '1.1rem' : '0.9rem' }}>
    {(name || '?').trim().split(/\s+/).pop()?.[0]?.toUpperCase() || '?'}
  </div>;
}

export default function DoctorPatients() {
  const toast = useToast();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [openAppointmentId, setOpenAppointmentId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await clinicService.getMySessions({ page: 0, size: 200 });
      const sessions = res.data?.result?.content || [];
      const lists = await Promise.all(sessions.map((s) =>
        clinicService.getSessionAppointments(s.id).then((r) => (r.data?.result || []).map((a) => ({ appointment: a, session: s }))).catch(() => [])));
      const byPatient = new Map();
      lists.flat().forEach((v) => {
        const a = v.appointment;
        if (!byPatient.has(a.patientId)) {
          byPatient.set(a.patientId, { patientId: a.patientId, name: a.patientName, phone: a.patientPhone, email: a.patientEmail,
            gender: a.patientGender, address: a.patientAddress, avatar: a.patientAvatar, visits: [] });
        }
        byPatient.get(a.patientId).visits.push(v);
      });
      const list = [...byPatient.values()].map((p) => ({ ...p, visits: p.visits.sort((x, y) => visitKey(y).localeCompare(visitKey(x))) }))
        .sort((x, y) => visitKey(y.visits[0]).localeCompare(visitKey(x.visits[0])));
      setPatients(list);
      setSelectedId((cur) => (cur && list.some((p) => p.patientId === cur) ? cur : list[0]?.patientId ?? null));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không tải được danh sách bệnh nhân'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const k = norm(keyword.trim());
    return k ? patients.filter((p) => norm(p.name).includes(k) || (p.phone || '').includes(keyword.trim())) : patients;
  }, [patients, keyword]);
  const selected = patients.find((p) => p.patientId === selectedId);

  return (
    <div style={{ paddingBottom: 32 }}>
      <style>{PAGE_CSS}</style>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: '1.45rem', fontWeight: 800, color: 'var(--gray-900)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Users size={24} style={{ color: 'var(--doctor-accent)' }} /> Bệnh nhân của tôi
          </h1>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--gray-500)' }}>Những bệnh nhân đã khám hoặc có lịch khám với bạn. Chọn một bệnh nhân để xem lịch sử khám.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={14} className={loading ? 'spin-slow' : ''} /> Tải lại
        </button>
      </div>

      <div className="dp-layout">
        {/* ===== Danh sách bệnh nhân ===== */}
        <div className="card" style={{ padding: 12 }}>
          <div style={{ position: 'relative', marginBottom: 10 }}>
            <Search size={16} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input className="form-input" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm theo tên hoặc số điện thoại"
              style={{ width: '100%', padding: '9px 10px 9px 32px', border: '1px solid #e2e8f0', borderRadius: 8, boxSizing: 'border-box' }} />
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', padding: '0 4px 6px' }}>{filtered.length} bệnh nhân</div>
          <div style={{ maxHeight: '68vh', overflowY: 'auto' }}>
            {loading ? <p style={{ padding: 16, textAlign: 'center', color: 'var(--gray-500)' }}>Đang tải…</p>
              : filtered.length === 0 ? <p style={{ padding: 16, textAlign: 'center', color: 'var(--gray-500)', fontSize: '0.85rem' }}>
                {patients.length ? 'Không có bệnh nhân khớp từ khóa.' : 'Bạn chưa có bệnh nhân nào.'}</p>
              : filtered.map((p) => (
                <button key={p.patientId} type="button" className={`dp-item ${p.patientId === selectedId ? 'active' : ''}`} onClick={() => setSelectedId(p.patientId)}>
                  <Avatar name={p.name} src={p.avatar} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--gray-900)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name || 'Bệnh nhân #' + p.patientId}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{p.phone || 'Chưa có SĐT'}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--gray-400)' }}>{p.visits.length} lần khám · gần nhất {fmtDate(p.visits[0].session.examDate)}</div>
                  </div>
                </button>
              ))}
          </div>
        </div>

        {/* ===== Lịch sử khám của bệnh nhân đã chọn ===== */}
        {!selected ? (
          <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--gray-500)' }}>
            {loading ? 'Đang tải…' : 'Chọn một bệnh nhân ở danh sách bên trái.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card" style={{ padding: 16, display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              <Avatar name={selected.name} src={selected.avatar} size={52} />
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--gray-900)' }}>
                  {selected.name || 'Bệnh nhân #' + selected.patientId}
                  <span style={{ marginLeft: 8, fontSize: '0.75rem', fontWeight: 600, color: 'var(--gray-500)' }}>Mã BN: #{selected.patientId}{selected.gender ? ' · ' + (GENDER[selected.gender] || selected.gender) : ''}</span>
                </div>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 6, fontSize: '0.8rem', color: 'var(--gray-600)' }}>
                  {selected.phone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Phone size={13} /> {selected.phone}</span>}
                  {selected.email && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Mail size={13} /> {selected.email}</span>}
                  {selected.address && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MapPin size={13} /> {selected.address}</span>}
                </div>
              </div>
              <div style={{ textAlign: 'center', padding: '6px 14px', borderRadius: 10, background: '#eff6ff' }}>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#1d4ed8' }}>{selected.visits.length}</div>
                <div style={{ fontSize: '0.72rem', color: '#1e40af' }}>lần khám</div>
              </div>
            </div>

            <div>
              <h3 style={{ margin: '0 0 10px', fontSize: '0.95rem', fontWeight: 700, color: 'var(--gray-800)' }}>Lịch sử khám với bạn</h3>
              {selected.visits.map(({ appointment: a, session: s }) => {
                const st = STATUS[a.status] || { label: a.status, bg: '#f1f5f9', color: '#475569' };
                return (
                  <div key={a.id} className="dp-visit">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--gray-900)' }}>
                        <CalendarDays size={15} style={{ color: 'var(--doctor-accent)' }} /> {fmtDate(s.examDate)} · {SHIFT[s.shift] || s.shift}
                      </span>
                      <span style={{ padding: '2px 9px', borderRadius: 999, background: st.bg, color: st.color, fontSize: '0.72rem', fontWeight: 700 }}>{st.label}</span>
                      {a.queueNumber != null && <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>STT #{a.queueNumber}</span>}
                      <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpenAppointmentId(a.id)}
                        style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <FileText size={14} /> Mở hồ sơ
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginTop: 10, fontSize: '0.83rem' }}>
                      <div><div style={{ fontSize: '0.72rem', color: 'var(--gray-500)' }}>Triệu chứng</div><div style={{ color: 'var(--gray-800)' }}>{a.symptoms || '—'}</div></div>
                      <div><div style={{ fontSize: '0.72rem', color: 'var(--gray-500)' }}>Chẩn đoán</div><div style={{ color: 'var(--gray-800)', fontWeight: a.diagnosis ? 600 : 400 }}>{a.diagnosis || 'Chưa chẩn đoán'}</div></div>
                    </div>
                    {a.doctorNote && <div style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--gray-600)', whiteSpace: 'pre-wrap' }}>Ghi chú: {a.doctorNote}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {openAppointmentId && (
        <AppointmentDetailModal appointmentId={openAppointmentId} onClose={() => setOpenAppointmentId(null)} onRefreshParent={load} />
      )}
    </div>
  );
}
