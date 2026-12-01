const router = require('express').Router();
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../middleware/upload');

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const FIELDS = ['title', 'category', 'description', 'location', 'date', 'type', 'status'];

// Public: browse with search, filters, sorting and pagination
router.get('/', async (req, res, next) => {
  try {
    const { q, category, type, location, status, sort = 'newest' } = req.query;
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 9, 1), 30);
    const filter = {};
    if (q) { const rx = new RegExp(escapeRegex(q), 'i'); filter.$or = [{ title: rx }, { description: rx }]; }
    if (category) filter.category = String(category);
    if (type) filter.type = String(type);
    if (status) filter.status = String(status);
    if (location) filter.location = new RegExp(escapeRegex(location), 'i');
    const [items, total] = await Promise.all([
      Item.find(filter).populate('owner', 'name').sort({ date: sort === 'oldest' ? 1 : -1 }).skip((page - 1) * limit).limit(limit),
      Item.countDocuments(filter)
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
  } catch (e) { next(e); }
});

// Public: numbers for the home page strip
router.get('/stats', async (req, res, next) => {
  try {
    const [lost, found, returned] = await Promise.all([
      Item.countDocuments({ type: 'lost', status: 'open' }),
      Item.countDocuments({ type: 'found', status: 'open' }),
      Item.countDocuments({ status: 'returned' })
    ]);
    res.json({ lost, found, returned });
  } catch (e) { next(e); }
});

router.get('/mine', protect, async (req, res, next) => {
  try { res.json(await Item.find({ owner: req.user._id }).sort({ createdAt: -1 })); } catch (e) { next(e); }
});

router.get('/admin/all', protect, adminOnly, async (req, res, next) => {
  try { res.json(await Item.find().populate('owner', 'name email').sort({ createdAt: -1 })); } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).populate('owner', 'name department');
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    res.json(item);
  } catch (e) { next(e); }
});

router.post('/', protect, upload.single('image'), async (req, res, next) => {
  try {
    const data = { owner: req.user._id };
    FIELDS.filter((f) => f !== 'status').forEach((f) => (data[f] = req.body[f]));
    if (req.file) data.image = '/uploads/' + req.file.filename;
    res.status(201).json(await Item.create(data));
  } catch (e) { if (req.file) upload.removeFile(req.file.filename); next(e); }
});

router.patch('/:id', protect, upload.single('image'), async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    if (String(item.owner) !== String(req.user._id) && req.user.role !== 'admin')
      return res.status(403).json({ message: 'You can only edit your own reports.' });
    FIELDS.forEach((f) => { if (req.body[f] !== undefined && req.body[f] !== '') item[f] = req.body[f]; });
    if (req.file) { upload.removeFile(item.image); item.image = '/uploads/' + req.file.filename; }
    await item.save();
    res.json(item);
  } catch (e) { next(e); }
});

router.delete('/:id', protect, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    if (String(item.owner) !== String(req.user._id) && req.user.role !== 'admin')
      return res.status(403).json({ message: 'You can only delete your own reports.' });
    upload.removeFile(item.image);
    await Promise.all([item.deleteOne(), Claim.deleteMany({ item: item._id })]);
    res.json({ message: 'Report deleted.' });
  } catch (e) { next(e); }
});

module.exports = router;
