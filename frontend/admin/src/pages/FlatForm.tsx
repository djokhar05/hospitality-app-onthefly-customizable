import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../lib/api";

const AMENITY_OPTIONS = [
  "WiFi",
  "Air Conditioning",
  "Smart TV",
  "Kitchen",
  "Kitchenette",
  "Washer",
  "Washer/Dryer",
  "Safe",
  "Work Desk",
  "Balcony",
  "Dining Area",
  "Full Kitchen",
  "Parking",
  "Gym",
  "Pool",
  "Heating",
];

const GALLERY_CATEGORIES = [
  { key: "livingArea", label: "Living Area" },
  { key: "dining", label: "Dining" },
  { key: "bedrooms", label: "Bedrooms", hasSubcategories: true },
  { key: "bathrooms", label: "Bathrooms", hasSubcategories: true },
  { key: "exterior", label: "Exterior" },
  { key: "kitchen", label: "Kitchen" },
  { key: "laundry", label: "Laundry" },
];

type RoomGallery = {
  livingArea?: { images: string[] };
  dining?: { images: string[] };
  bedrooms?: Record<string, { images: string[] }>;
  bathrooms?: Record<string, { images: string[] }>;
  exterior?: { images: string[] };
  kitchen?: { images: string[] };
  laundry?: { images: string[] };
};

export default function FlatForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;

  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    shortDescription: "",
    pricePerNight: 0,
    capacity: 1,
    size: "",
    beds: 1,
    bathrooms: 1,
    amenities: [] as string[],
    featuredImages: [] as string[],
    roomGallery: {} as RoomGallery,
    status: "active",
    checkInTime: "14:00",
    checkOutTime: "12:00",
    doorCode: "",
    wifiSSID: "",
    wifiPassword: "",
    parkingInfo: "",
  });
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Featured images upload state
  const [featUploading, setFeatUploading] = useState(false);
  const [featStatus, setFeatStatus] = useState("");
  const featFileRef = useRef<HTMLInputElement>(null);

  // Room gallery upload state
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryStatus, setGalleryStatus] = useState("");
  const galleryFileRef = useRef<HTMLInputElement>(null);

  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeSubcategory, setActiveSubcategory] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (isEdit) {
      api
        .get(`/flats/${id}`)
        .then(({ data }) => {
          const f = data.data.flat;
          const beds = f.beds || 1;
          const bathrooms = f.bathrooms || 1;
          const existingRg = f.roomGallery || {};

          // Auto-generate bedroom and bathroom subcategories from beds/bathrooms count
          const rg = { ...existingRg };

          const bedSubs: Record<string, { images: string[] }> = {};
          for (let i = 1; i <= beds; i++) {
            const key = `Bedroom ${i}`;
            bedSubs[key] = rg.bedrooms?.[key] || { images: [] };
          }
          if (rg.bedrooms) {
            for (const extraKey of Object.keys(rg.bedrooms)) {
              if (!bedSubs[extraKey]) bedSubs[extraKey] = rg.bedrooms[extraKey];
            }
          }
          rg.bedrooms = bedSubs;

          const bathSubs: Record<string, { images: string[] }> = {};
          for (let i = 1; i <= bathrooms; i++) {
            const key = `Bathroom ${i}`;
            bathSubs[key] = rg.bathrooms?.[key] || { images: [] };
          }
          if (rg.bathrooms) {
            for (const extraKey of Object.keys(rg.bathrooms)) {
              if (!bathSubs[extraKey])
                bathSubs[extraKey] = rg.bathrooms[extraKey];
            }
          }
          rg.bathrooms = bathSubs;

          setForm({
            name: f.name || "",
            slug: f.slug || "",
            description: f.description || "",
            shortDescription: f.shortDescription || "",
            pricePerNight: f.pricePerNight || 0,
            capacity: f.capacity || 1,
            size: f.size || "",
            beds,
            bathrooms,
            amenities: f.amenities || [],
            featuredImages: f.featuredImages || [],
            roomGallery: rg,
            status: f.status || "active",
            checkInTime: f.checkInTime || "14:00",
            checkOutTime: f.checkOutTime || "12:00",
            doorCode: f.doorCode || "",
            wifiSSID: f.wifiSSID || "",
            wifiPassword: f.wifiPassword || "",
            parkingInfo: f.parkingInfo || "",
          });
        })
        .catch(() => setError("Failed to load flat"))
        .finally(() => setLoading(false));
    }
  }, [id, isEdit]);

  const update = (field: string, value: any) => {
    setForm((f) => {
      const updated = { ...f, [field]: value };

      // Auto-generate bedroom subcategories when bed count changes
      if (field === "beds") {
        const count = Number(value) || 0;
        const rg = { ...updated.roomGallery };
        const bedrooms: Record<string, { images: string[] }> = {};
        for (let i = 1; i <= count; i++) {
          const key = `Bedroom ${i}`;
          bedrooms[key] = rg.bedrooms?.[key] || { images: [] };
        }
        // Preserve any extra manually added subcategories
        if (rg.bedrooms) {
          for (const extraKey of Object.keys(rg.bedrooms)) {
            if (!bedrooms[extraKey]) {
              bedrooms[extraKey] = rg.bedrooms[extraKey];
            }
          }
        }
        rg.bedrooms = bedrooms;
        updated.roomGallery = rg;
      }

      // Auto-generate bathroom subcategories when bathroom count changes
      if (field === "bathrooms") {
        const count = Number(value) || 0;
        const rg = { ...updated.roomGallery };
        const bathrooms: Record<string, { images: string[] }> = {};
        for (let i = 1; i <= count; i++) {
          const key = `Bathroom ${i}`;
          bathrooms[key] = rg.bathrooms?.[key] || { images: [] };
        }
        if (rg.bathrooms) {
          for (const extraKey of Object.keys(rg.bathrooms)) {
            if (!bathrooms[extraKey]) {
              bathrooms[extraKey] = rg.bathrooms[extraKey];
            }
          }
        }
        rg.bathrooms = bathrooms;
        updated.roomGallery = rg;
      }

      return updated;
    });
  };

  const toggleAmenity = (a: string) => {
    setForm((f) => ({
      ...f,
      amenities: f.amenities.includes(a)
        ? f.amenities.filter((x) => x !== a)
        : [...f.amenities, a],
    }));
  };

  // ── Upload to S3 / local (shared helper) ──────────────
  const uploadFile = async (file: File): Promise<string> => {
    if (!file.type.startsWith("image/"))
      throw new Error(
        "Please select an image file (JPG, PNG, WebP, GIF, AVIF)",
      );
    if (file.size > 5 * 1024 * 1024)
      throw new Error("Image too large. Max size is 5MB.");

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'hospitality_dev');
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'r9v71tir'}/image/upload`,
      { method: 'POST', body: formData },
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Cloudinary upload failed');
    return data.secure_url;
  };

  // ── Featured image upload (always adds to featuredImages, max 4 total) ──
  const handleFeatUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setFeatUploading(true);
    setError("");

    const currentCount = form.featuredImages?.length || 0;
    const maxSlots = 4 - currentCount;
    if (maxSlots <= 0) {
      setFeatStatus("Maximum 4 featured images allowed. Remove some first.");
      setFeatUploading(false);
      return;
    }

    // Only upload as many as slots allow
    const toUpload = Array.from(files).slice(0, maxSlots);
    const skipped = files.length - toUpload.length;
    setFeatStatus(
      `Uploading ${toUpload.length} image(s)...${skipped > 0 ? ` (${skipped} skipped, max 4 total)` : ""}`,
    );

    let success = 0;
    let errors: string[] = [];
    try {
      const uploads = toUpload.map(async (file) => {
        try {
          const url = await uploadFile(file);
          success++;
          return url;
        } catch (err: any) {
          errors.push(`${file.name}: ${err.message}`);
          return null;
        }
      });
      const urls = (await Promise.all(uploads)).filter(Boolean) as string[];
      if (urls.length > 0) {
        setForm((f) => ({
          ...f,
          featuredImages: [...(f.featuredImages || []), ...urls],
        }));
      }
      if (errors.length === 0) {
        setFeatStatus(`${success} image(s) added to featured images ✅`);
      } else {
        setFeatStatus(`${success} uploaded, ${errors.length} failed`);
      }
    } catch (err: any) {
      setFeatStatus(err.message || "Upload failed");
    } finally {
      setFeatUploading(false);
      if (featFileRef.current) featFileRef.current.value = "";
    }
  };

  // ── Gallery image upload (always adds to the selected category) ──
  const handleGalleryUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (!activeCategory) {
      setGalleryStatus("Select a category first");
      return;
    }
    setGalleryUploading(true);
    setGalleryStatus(`Uploading ${files.length} image(s)...`);
    let success = 0;
    let errors: string[] = [];
    try {
      const uploads = Array.from(files).map(async (file) => {
        try {
          const url = await uploadFile(file);
          success++;
          return url;
        } catch (err: any) {
          errors.push(`${file.name}: ${err.message}`);
          return null;
        }
      });
      const urls = (await Promise.all(uploads)).filter(Boolean) as string[];
      const cat = activeCategory;
      const sub = activeSubcategory;
      if (urls.length > 0) {
        setForm((f) => {
          const rg = { ...f.roomGallery };
          if (sub) {
            const parent = {
              ...((rg[cat as keyof RoomGallery] as Record<
                string,
                { images: string[] }
              >) || {}),
            };
            const subCat = { ...(parent[sub] || { images: [] }) };
            subCat.images = [...(subCat.images || []), ...urls];
            parent[sub] = subCat;
            (rg as any)[cat] = parent;
          } else {
            const entry = { ...((rg as any)[cat] || { images: [] }) };
            entry.images = [...(entry.images || []), ...urls];
            (rg as any)[cat] = entry;
          }
          return { ...f, roomGallery: rg };
        });
      }
      const label = GALLERY_CATEGORIES.find((c) => c.key === cat)?.label || cat;
      if (errors.length === 0) {
        setGalleryStatus(
          `${success} image(s) added to ${label}${sub ? ` / ${sub}` : ""} ✅`,
        );
      } else {
        setGalleryStatus(
          `${success} uploaded to ${label}${sub ? ` / ${sub}` : ""}, ${errors.length} failed`,
        );
      }
    } catch (err: any) {
      setGalleryStatus(err.message || "Upload failed");
    } finally {
      setGalleryUploading(false);
      if (galleryFileRef.current) galleryFileRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        pricePerNight: Number(form.pricePerNight),
        capacity: Number(form.capacity),
        beds: Number(form.beds),
        bathrooms: Number(form.bathrooms),
      };
      if (isEdit) {
        await api.put(`/flats/${id}`, payload);
      } else {
        const res = await api.post("/flats", payload);
        // If creating new, set the id so we stay on the edit page
        if (res.data?.data?.flat?._id) {
          navigate(`/flats/${res.data.data.flat._id}`, { replace: true });
        }
      }
      setError("");
      setSaving(false);
      // Show success message briefly
      const btn = document.querySelector(
        ".form-actions .btn-primary",
      ) as HTMLElement;
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = "✅ Saved!";
        setTimeout(() => {
          btn.textContent = orig;
        }, 2000);
      }
      return;
    } catch (err: any) {
      setError(err.response?.data?.error?.message || "Failed to save flat");
    } finally {
      setSaving(false);
    }
  };

  const removeCategoryImage = (
    catKey: string,
    subKey: string | undefined,
    index: number,
  ) => {
    setForm((f) => {
      const rg = { ...f.roomGallery };
      if (subKey) {
        const parent = { ...(rg as any)[catKey] };
        const sub = { ...parent[subKey] };
        sub.images = sub.images.filter((_: string, i: number) => i !== index);
        parent[subKey] = sub;
        (rg as any)[catKey] = parent;
      } else {
        const entry = { ...(rg as any)[catKey] };
        entry.images = entry.images.filter(
          (_: string, i: number) => i !== index,
        );
        (rg as any)[catKey] = entry;
      }
      return { ...f, roomGallery: rg };
    });
  };

  if (loading) return <div className="loading-screen">Loading flat...</div>;

  return (
    <div className="page">
      <div className="page-header">
        <h1>{isEdit ? "Edit Flat" : "Add Flat"}</h1>
        <button className="btn" onClick={() => navigate("/flats")}>
          ← Back
        </button>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      <form onSubmit={handleSubmit} className="form-card">
        <div className="form-section">
          <h3>Basic Info</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Name</label>
              <input
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Slug</label>
              <input
                value={form.slug}
                onChange={(e) => update("slug", e.target.value)}
                placeholder="auto-generated"
              />
            </div>
            <div className="form-group">
              <label>Short Description</label>
              <input
                value={form.shortDescription}
                onChange={(e) => update("shortDescription", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Price/Night (₦)</label>
              <input
                type="number"
                value={form.pricePerNight}
                onChange={(e) => update("pricePerNight", e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Capacity</label>
              <input
                type="number"
                value={form.capacity}
                onChange={(e) => update("capacity", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Size</label>
              <input
                value={form.size}
                onChange={(e) => update("size", e.target.value)}
                placeholder="45 m²"
              />
            </div>
            <div className="form-group">
              <label>Beds</label>
              <input
                type="number"
                value={form.beds}
                onChange={(e) => update("beds", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Bathrooms</label>
              <input
                type="number"
                value={form.bathrooms}
                onChange={(e) => update("bathrooms", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Status</label>
              <select
                value={form.status}
                onChange={(e) => update("status", e.target.value)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="maintenance">Maintenance</option>
                <option value="decommissioned">Decommissioned</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              rows={4}
            />
          </div>
        </div>

        {/* ════════ FEATURED IMAGES ════════ */}
        <div
          className="form-section"
          style={{
            border: "2px solid var(--primary)",
            borderRadius: "var(--radius)",
            padding: 20,
          }}
        >
          <h3 style={{ color: "var(--primary)" }}>⭐ Featured Images</h3>
          <p
            className="text-body-secondary text-sm"
            style={{ marginBottom: 16 }}
          >
            These images appear on the <strong>flats listing page</strong> as
            the apartment thumbnail and in the hero area on the detail page. The{" "}
            <strong>first image</strong> is the main thumbnail.
          </p>

          <input
            ref={featFileRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: "none" }}
            onChange={handleFeatUpload}
          />
          <div
            className="d-flex align-items-center gap-3 flex-wrap"
            style={{ marginBottom: 12 }}
          >
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => featFileRef.current?.click()}
              disabled={featUploading}
            >
              {featUploading ? "⏳ Uploading..." : "📁 Upload Featured Images"}
            </button>
          </div>

          {featStatus && (
            <div
              className="upload-alert upload-alert-success"
              style={{ marginBottom: 12 }}
            >
              <span>{featStatus}</span>
            </div>
          )}

          <div className="image-scroll-row" style={{ marginBottom: 12 }}>
            {(form.featuredImages || []).map((url, i) => (
              <div
                key={i}
                className="image-thumb-wrapper"
                style={{ width: 100, height: 75 }}
              >
                <img src={url} alt="" />
                <button
                  type="button"
                  className="image-delete-btn"
                  onClick={() =>
                    update(
                      "featuredImages",
                      form.featuredImages.filter((_, j) => j !== i),
                    )
                  }
                >
                  ×
                </button>
              </div>
            ))}
            {(form.featuredImages || []).length === 0 && (
              <div
                className="image-placeholder"
                style={{ width: 200, height: 100 }}
              >
                <div className="image-placeholder-icon">🖼️</div>
                <p className="image-placeholder-text">No featured images</p>
              </div>
            )}
          </div>

          <div className="url-input-group">
            <span className="url-input-icon">🔗</span>
            <input
              type="url"
              className="url-input-field"
              placeholder="Or paste image URL..."
              id="featUrlInput"
            />
            <button
              type="button"
              className="btn btn-outline-primary url-input-btn"
              onClick={() => {
                const input = document.getElementById(
                  "featUrlInput",
                ) as HTMLInputElement;
                if (input.value) {
                  update("featuredImages", [
                    ...(form.featuredImages || []),
                    input.value,
                  ]);
                  input.value = "";
                }
              }}
            >
              + Add URL
            </button>
          </div>
        </div>

        {/* ════════ ROOM GALLERY ════════ */}
        <div className="form-section" style={{ marginTop: 24 }}>
          <h3>🏠 Room Gallery</h3>
          <p
            className="text-body-secondary text-sm"
            style={{ marginBottom: 16 }}
          >
            Organised images of each room/area in the apartment. Select a
            category, then upload images. Bedrooms and Bathrooms support
            subcategories (e.g. "Room 1", "Room 2").
          </p>

          <input
            ref={galleryFileRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: "none" }}
            onChange={handleGalleryUpload}
          />

          <div style={{ marginBottom: 16 }}>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              {GALLERY_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  className={`btn btn-sm ${activeCategory === cat.key ? "btn-primary" : "btn-outline-secondary"}`}
                  onClick={() => {
                    setActiveCategory(cat.key);
                    setActiveSubcategory(null);
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Subcategory pills */}
            {activeCategory &&
              GALLERY_CATEGORIES.find((c) => c.key === activeCategory)
                ?.hasSubcategories &&
              (() => {
                const parent = (form.roomGallery as any)[activeCategory];
                const subKeys = parent ? Object.keys(parent) : [];
                if (subKeys.length === 0) return null;
                return (
                  <div className="d-flex gap-1 mt-2 flex-wrap">
                    {subKeys.map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        className={`btn btn-sm ${activeSubcategory === sk ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => setActiveSubcategory(sk)}
                      >
                        {sk} ({(parent[sk]?.images || []).length})
                      </button>
                    ))}
                  </div>
                );
              })()}
          </div>

          {/* Upload button for gallery — only enabled when a category is selected */}
          <div
            className="d-flex align-items-center gap-3 flex-wrap"
            style={{ marginBottom: 12 }}
          >
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => galleryFileRef.current?.click()}
              disabled={
                galleryUploading ||
                !activeCategory ||
                (!!(
                  activeCategory &&
                  GALLERY_CATEGORIES.find((c) => c.key === activeCategory)
                    ?.hasSubcategories
                ) &&
                  !activeSubcategory)
              }
            >
              {galleryUploading
                ? "⏳ Uploading..."
                : "📁 Upload to" +
                  (activeCategory
                    ? ` ${GALLERY_CATEGORIES.find((c) => c.key === activeCategory)?.label || activeCategory}${activeSubcategory ? ` / ${activeSubcategory}` : ""}`
                    : "...")}
            </button>
            {!activeCategory && (
              <span className="text-sm text-body-secondary mr-">
                &nbsp; Select a category above first
              </span>
            )}
            {activeCategory &&
              GALLERY_CATEGORIES.find((c) => c.key === activeCategory)
                ?.hasSubcategories &&
              !activeSubcategory && (
                <span className="text-sm text-body-secondary">
                  Select a subcategory above
                </span>
              )}
          </div>

          {galleryStatus && (
            <div
              className="upload-alert upload-alert-success"
              style={{ marginBottom: 12 }}
            >
              <span>{galleryStatus}</span>
            </div>
          )}

          {/* Per-category image previews — only show for active category or if it has images */}
          {GALLERY_CATEGORIES.map((cat) => {
            const parent = (form.roomGallery as any)[cat.key];
            const hasImages = (() => {
              if (!parent) return false;
              if (cat.hasSubcategories) {
                // Nested: check if any subcategory has images
                return Object.values(parent).some(
                  (s: any) => s?.images?.length > 0,
                );
              }
              // Simple: check images array
              return (parent as { images: string[] }).images?.length > 0;
            })();

            // Only show if active category OR it already has images
            if (activeCategory !== cat.key && !hasImages) return null;

            // Simple category
            if (!cat.hasSubcategories) {
              const images = parent?.images || [];
              return (
                <div key={cat.key} className="mb-3">
                  <h4 className="text-4 fw-600 mb-1">{cat.label}</h4>
                  {images.length > 0 ? (
                    <div className="image-scroll-row">
                      {images.map((url: string, i: number) => (
                        <div
                          key={i}
                          className="image-thumb-wrapper"
                          style={{ width: 80, height: 60 }}
                        >
                          <img src={url} alt="" />
                          <button
                            type="button"
                            className="image-delete-btn"
                            onClick={() =>
                              removeCategoryImage(cat.key, undefined, i)
                            }
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-body-tertiary text-sm">
                      No images uploaded yet
                    </span>
                  )}
                </div>
              );
            }

            // Nested subcategories (bedrooms / bathrooms)
            const subKeys = parent ? Object.keys(parent) : [];
            return (
              <div key={cat.key} className="mb-3">
                <h4 className="text-4 fw-600 mb-1">{cat.label}</h4>
                {subKeys.map((sk) => {
                  const sub = parent[sk];
                  if (!sub?.images?.length) return null;
                  return (
                    <div key={sk} className="ms-3 mb-2">
                      <h5 className="text-3 fw-500 mb-1">{sk}</h5>
                      <div className="image-scroll-row">
                        {sub.images.map((url: string, i: number) => (
                          <div
                            key={i}
                            className="image-thumb-wrapper"
                            style={{ width: 80, height: 60 }}
                          >
                            <img src={url} alt="" />
                            <button
                              type="button"
                              className="image-delete-btn"
                              onClick={() =>
                                removeCategoryImage(cat.key, sk, i)
                              }
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {subKeys.every((sk) => !parent[sk]?.images?.length) && (
                  <span className="text-body-tertiary text-sm">
                    No images uploaded yet
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="form-section">
          <h3>Amenities</h3>
          <div className="checkbox-grid">
            {AMENITY_OPTIONS.map((a) => (
              <label key={a} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={form.amenities.includes(a)}
                  onChange={() => toggleAmenity(a)}
                />
                {a}
              </label>
            ))}
          </div>
        </div>

        <div className="form-section">
          <h3>Access Details</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Check-in Time</label>
              <input
                value={form.checkInTime}
                onChange={(e) => update("checkInTime", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Check-out Time</label>
              <input
                value={form.checkOutTime}
                onChange={(e) => update("checkOutTime", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Door Code</label>
              <input
                value={form.doorCode}
                onChange={(e) => update("doorCode", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>WiFi SSID</label>
              <input
                value={form.wifiSSID}
                onChange={(e) => update("wifiSSID", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>WiFi Password</label>
              <input
                value={form.wifiPassword}
                onChange={(e) => update("wifiPassword", e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Parking Info</label>
              <input
                value={form.parkingInfo}
                onChange={(e) => update("parkingInfo", e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save Flat"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => navigate("/flats")}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
