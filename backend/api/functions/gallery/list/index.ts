/**
 * GET /gallery — List gallery images.
 * Aggregates from both the `gallery` collection and flat images (featured + room gallery).
 * Supports pagination via ?page=&limit= query params.
 * Admin sees all images; public sees active ones.
 * Public may pass ?random=true&seed=<n> for a deterministic shuffled order (avoids repeats across pages).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams } from '../../../lib/responses';

export const handler = async (event: any) => {
  try {
    const db = await getDb();
    const params = getQueryParams(event);
    const page = Math.max(1, parseInt(params.page || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(params.limit || '12', 10)));
    const skip = (page - 1) * limit;
    const random = params.random === 'true';
    const seed = parseInt(params.seed || '0', 10) || 0;

    // Admin sees all, public sees only active
    const auth = event.requestContext?.authorizer;
    const isAdmin = !!(auth && auth.adminId);

    // ── 1. Get images from the gallery collection ──
    const galleryFilter: any = {};
    if (!isAdmin) galleryFilter.isActive = true;

    // ── 2. Get images from flats (featured + room gallery) ──
    // Public: include images from active, inactive and maintenance flats,
    // but exclude decommissioned flats.
    const flatFilter: any = {};
    if (!isAdmin) flatFilter.status = { $nin: ['decommissioned'] };

    const [galleryImages, flats, overrides] = await Promise.all([
      db.collection('gallery')
        .find(galleryFilter)
        .sort({ createdAt: -1 })
        .toArray(),
      db.collection('flats')
        .find(flatFilter, { projection: { _id: 1, name: 1, featuredImages: 1, roomGallery: 1, slug: 1, status: 1 } })
        .toArray(),
      db.collection('gallery_overrides').find({}).toArray(),
    ]);
    const overrideMap = new Map<string, any>();
    for (const o of overrides) overrideMap.set(o.imageId, o);

    // Map gallery collection images
    let allImages: any[] = [];
    for (const i of galleryImages) {
      allImages.push({
        id: i.imageId || i._id.toString(),
        imageUrl: i.imageUrl,
        thumbnailUrl: i.thumbnailUrl || i.imageUrl,
        title: i.title || '',
        alt: i.alt || '',
        category: i.category || 'general',
        isActive: i.isActive ?? true,
        source: 'gallery',
        flatId: null,
        flatName: null,
        createdAt: i.createdAt || new Date(),
      });
    }

    // Extract flat featured images
    for (const flat of flats) {
      const feat = flat.featuredImages || [];
      for (const url of feat) {
        const imgId = `feat_${flat._id.toString()}_${allImages.length}`;
        const override = overrideMap.get(imgId);
        const isActive = override ? (override.isActive ?? true) : true;
        allImages.push({
          id: imgId,
          imageUrl: url,
          thumbnailUrl: url,
          title: flat.name,
          alt: `${flat.name} - Featured`,
          category: 'featured',
          isActive,
          source: 'flat_featured',
          flatId: flat._id.toString(),
          flatName: flat.name,
          createdAt: new Date(),
        });
      }

      // Extract flat room gallery images
      const rg = flat.roomGallery || {};
      for (const catKey of Object.keys(rg)) {
        const cat = rg[catKey];
        if (!cat) continue;
        if (Array.isArray(cat.images)) {
          for (const url of cat.images) {
            const imgId = `room_${flat._id.toString()}_${allImages.length}`;
            const override = overrideMap.get(imgId);
            const isActive = override ? (override.isActive ?? true) : true;
            allImages.push({
              id: imgId,
              imageUrl: url,
              thumbnailUrl: url,
              title: `${flat.name} - ${catKey}`,
              alt: `${flat.name} - ${catKey}`,
              category: catKey,
              isActive,
              source: 'flat_room',
              flatId: flat._id.toString(),
              flatName: flat.name,
              createdAt: new Date(),
            });
          }
        } else {
          // Nested subcategories (bedrooms, bathrooms)
          for (const subKey of Object.keys(cat)) {
            const sub = cat[subKey];
            if (!sub || !Array.isArray(sub.images)) continue;
            for (const url of sub.images) {
              const imgId = `room_${flat._id.toString()}_${allImages.length}`;
              const override = overrideMap.get(imgId);
              const isActive = override ? (override.isActive ?? true) : true;
              allImages.push({
                id: imgId,
                imageUrl: url,
                thumbnailUrl: url,
                title: `${flat.name} - ${subKey}`,
                alt: `${flat.name} - ${subKey}`,
                category: subKey,
                isActive,
                source: 'flat_room',
                flatId: flat._id.toString(),
                flatName: flat.name,
                createdAt: new Date(),
              });
            }
          }
        }
      }
    }

    // For public, filter out hidden images
    if (!isAdmin) {
      allImages = allImages.filter((img) => img.isActive !== false);
    }

    if (random) {
      // Deterministic seeded shuffle so page 2 doesn't repeat page 1 images
      // (same seed + page → same order across requests)
      const seededShuffle = (arr: any[], seedNum: number): any[] => {
        const a = arr.slice();
        let s = seedNum || 1;
        for (let i = a.length - 1; i > 0; i--) {
          s = (s * 9301 + 49297) % 233280;
          const j = Math.floor((s / 233280) * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      };
      // Different seed per page so every page looks different, but is stable across reloads
      allImages = seededShuffle(allImages, seed + page);
    } else {
      // Sort by createdAt descending
      allImages.sort((a, b) => {
        const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return db - da;
      });
    }

    // Paginate
    const total = allImages.length;
    const paged = allImages.slice(skip, skip + limit);

    return success({
      images: paged,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasMore: page * limit < total,
      },
    });
  } catch (err: any) {
    console.error('Gallery list error:', err);
    return serverError(err.message);
  }
};