import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../lib/api';
import { confirmModal, showAlertModal } from '../components/AlertModal';

const PAGE_SIZE = 24;

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

export default function Gallery() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async (p: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const { data } = await api.get(`/gallery?page=${p}&limit=${PAGE_SIZE}`);
      const imgs = data.data.images || [];
      const pg = data.data.pagination;
      if (append) {
        setItems((prev) => [...prev, ...imgs]);
      } else {
        setItems(imgs);
      }
      setTotal(pg.total);
      setHasMore(pg.hasMore);
      setPage(p);
    } catch {}
    if (append) setLoadingMore(false);
    else setLoading(false);
  }, []);

  useEffect(() => { load(1, false); }, [load]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    if (!sentinelRef.current) return;
    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
          load(page + 1, true);
        }
      },
      { threshold: 0.1 }
    );
    observerRef.current.observe(sentinelRef.current);
    return () => observerRef.current?.disconnect();
  }, [hasMore, loadingMore, loading, page, load]);

  const toggleActive = async (item: any) => {
    const id = item.id;
    setTogglingId(id);
    try {
      await api.patch(`/gallery/${id}`, { isActive: !item.isActive });
      setItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, isActive: !i.isActive } : i))
      );
    } catch {}
    setTogglingId(null);
  };

  const remove = async (item: any) => {
    confirmModal(`Delete "${item.title || 'this image'}"?`, async () => {
      try {
        await api.delete(`/gallery/${item.id}`);
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        setTotal((t) => t - 1);
        showAlertModal('Image deleted successfully', 'success');
      } catch {
        showAlertModal('Failed to delete image', 'error');
      }
    });
  };

  const sourceLabel = (src: string) => {
    const labels: Record<string, string> = {
      gallery: 'Gallery',
      flat_featured: 'Flat Featured',
      flat_room: 'Flat Room',
    };
    return labels[src] || src;
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      showAlertModal('Invalid file type. Allowed: JPEG, PNG, WebP, GIF, AVIF', 'error');
      return;
    }
    setUploadFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setUploadPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleUpload = async () => {
    if (!uploadFile) {
      showAlertModal('Please select an image first', 'error');
      return;
    }
    setUploading(true);
    try {
      // 1. Upload directly to Cloudinary (unsigned upload)
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'hospitality_dev');
      const cloudRes = await fetch(
        `https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'r9v71tir'}/image/upload`,
        { method: 'POST', body: formData },
      );
      const cloudData = await cloudRes.json();
      if (!cloudRes.ok) throw new Error(cloudData.error?.message || 'Cloudinary upload failed');
      const publicUrl = cloudData.secure_url;

      // 2. Create the gallery record
      await api.post('/gallery', {
        imageUrl: publicUrl,
        thumbnailUrl: publicUrl,
        title: uploadTitle.trim() || 'Gallery image',
        alt: uploadTitle.trim() || 'Gallery image',
        category: 'general',
      });

      showAlertModal('Image uploaded to gallery!', 'success');
      setShowUploadModal(false);
      setUploadFile(null);
      setUploadPreview('');
      setUploadTitle('');
      // Refresh gallery from first page
      setPage(1);
      load(1, false);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to upload image';
      showAlertModal(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="page">
        <div className="page-header"><h1>Gallery</h1></div>
        <div className="gallery-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="gallery-skeleton">
              <div className="skeleton-img" />
              <div className="skeleton-text" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Gallery <span className="text-body-tertiary text-sm fw-400">({total} images)</span></h1>
        <button className="btn btn-primary" onClick={() => setShowUploadModal(true)}>
          + Upload Image
        </button>
      </div>

      <div className="gallery-grid">
        {items.map((item) => (
          <div key={item.id} className={`gallery-item ${!item.isActive ? 'gallery-item-dimmed' : ''}`}>
            <img src={item.imageUrl} alt={item.alt || item.title || 'Gallery image'} />
            <div className="gallery-item-badge">
              <span className={`badge ${item.isActive ? 'badge-success' : 'badge-muted'}`}>
                {item.isActive ? 'Visible' : 'Hidden'}
              </span>
              <span className="badge badge-info text-2">{sourceLabel(item.source)}</span>
            </div>
            {(item.title || item.flatName) && (
              <div className="gallery-item-label">
                {item.title && <strong>{item.title}</strong>}
                {item.flatName && <span className="text-2"> — {item.flatName}</span>}
              </div>
            )}
            <div className="gallery-item-overlay">
              <button
                className={`btn btn-small ${item.isActive ? 'btn-warning' : 'btn-success'}`}
                onClick={() => toggleActive(item)}
                disabled={togglingId === item.id}
              >
                {togglingId === item.id ? '...' : item.isActive ? 'Hide' : 'Show'}
              </button>
              <button className="btn btn-small btn-danger" onClick={() => remove(item)}>Delete</button>
            </div>
          </div>
        ))}
      </div>

      {/* Sentinel for infinite scroll */}
      <div ref={sentinelRef} style={{ height: 20 }} />
      {loadingMore && (
        <div className="gallery-grid" style={{ marginTop: 0 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={`sk-${i}`} className="gallery-skeleton">
              <div className="skeleton-img" />
              <div className="skeleton-text" />
            </div>
          ))}
        </div>
      )}
      {!hasMore && items.length > 0 && (
        <p className="text-center text-body-tertiary py-3">All images loaded</p>
      )}
      {!loading && items.length === 0 && (
        <div className="empty-state">No images in gallery yet</div>
      )}

      {/* ── Upload Modal ── */}
      {showUploadModal && (
        <div className="modal-overlay" onClick={() => !uploading && setShowUploadModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🖼️ Upload Gallery Image</h3>
              <button className="modal-close" onClick={() => !uploading && setShowUploadModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div
                style={{
                  marginBottom: 16,
                  textAlign: 'center',
                  cursor: 'pointer',
                  border: '2px dashed var(--border)',
                  borderRadius: 10,
                  padding: uploadPreview ? 8 : '32px 16px',
                  background: '#fafbfc',
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadPreview ? (
                  <img src={uploadPreview} alt="Preview" style={{ maxHeight: 240, maxWidth: '100%', borderRadius: 8 }} />
                ) : (
                  <div>
                    <div style={{ fontSize: 40, marginBottom: 8 }}>📁</div>
                    <p style={{ color: 'var(--text-light)', margin: 0 }}>
                      Click to select an image<br />
                      <span style={{ fontSize: 12 }}>JPEG, PNG, WebP, GIF, AVIF</span>
                    </p>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleFileSelect}
              />
              <div className="form-group" style={{ marginBottom: 8 }}>
                <label>Title (optional)</label>
                <input
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g. Lobby Lounge"
                />
              </div>
            </div>
            <div style={{ padding: '14px 22px', borderTop: '1px solid var(--border)', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setShowUploadModal(false)} disabled={uploading}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleUpload} disabled={uploading || !uploadFile}>
                {uploading ? 'Uploading...' : 'Upload to Gallery'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}