export const CLASSES = ['Viêm quanh chóp', 'Sâu răng', 'Răng khôn', 'Mất răng', 'Miếng trám', 'Điều trị tủy', 'Implant', 'Mão sứ', 'Cầu răng sứ'];
export const COLORS = ['#dc2626','#f97316','#3b82f6','#8b5cf6','#14b8a6','#22c55e','#eab308','#ec4899','#06b6d4'];
export const counts = (boxes = []) => CLASSES.map((_, i) => boxes.filter(b => b.class_id === i && !b.excluded).length);
export const fromAnalysis = (result) => result.detections.map((d, i) => ({id: 'ai-' + i, class_id: d.class_id, bbox_xyxy: d.bbox_xyxy, source: 'ai', score: d.score, excluded: false}));
// '2026-12-02' -> '02/12/2026'
export const fmtDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
