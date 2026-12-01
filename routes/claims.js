const router = require('express').Router();
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { protect, adminOnly } = require('../middleware/auth');

const populate = [
  { path: 'item', select: 'title type status owner image' },
  { path: 'claimant', select: 'name email department' }
];

router.post('/', protect, async (req, res, next) => {
  try {
    const item = await Item.findById(req.body.itemId);
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    if (String(item.owner) === String(req.user._id)) return res.status(400).json({ message: 'You cannot claim your own report.' });
    if (item.status !== 'open') return res.status(400).json({ message: 'This item is no longer open for claims.' });
    if (await Claim.findOne({ item: item._id, claimant: req.user._id }))
      return res.status(409).json({ message: 'You have already claimed this item.' });
    res.status(201).json(await Claim.create({ item: item._id, claimant: req.user._id, message: req.body.message }));
  } catch (e) { next(e); }
});

router.get('/mine', protect, async (req, res, next) => {
  try { res.json(await Claim.find({ claimant: req.user._id }).populate(populate).sort({ createdAt: -1 })); } catch (e) { next(e); }
});

router.get('/received', protect, async (req, res, next) => {
  try {
    const ids = (await Item.find({ owner: req.user._id }).select('_id')).map((i) => i._id);
    res.json(await Claim.find({ item: { $in: ids } }).populate(populate).sort({ createdAt: -1 }));
  } catch (e) { next(e); }
});

router.get('/admin/all', protect, adminOnly, async (req, res, next) => {
  try { res.json(await Claim.find().populate(populate).sort({ createdAt: -1 })); } catch (e) { next(e); }
});

router.patch('/:id', protect, async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Status must be approved or rejected.' });
    const claim = await Claim.findById(req.params.id);
    if (!claim) return res.status(404).json({ message: 'Claim not found.' });
    const item = await Item.findById(claim.item);
    if (!item) return res.status(404).json({ message: 'The item for this claim no longer exists.' });
    if (String(item.owner) !== String(req.user._id) && req.user.role !== 'admin')
      return res.status(403).json({ message: 'Only the item owner or an admin can decide a claim.' });
    if (claim.status !== 'pending') return res.status(400).json({ message: 'This claim was already decided.' });
    claim.status = status;
    await claim.save();
    if (status === 'approved') {
      item.status = 'claimed';
      await item.save();
      await Claim.updateMany({ item: item._id, _id: { $ne: claim._id }, status: 'pending' }, { status: 'rejected' });
    }
    res.json(claim);
  } catch (e) { next(e); }
});

module.exports = router;
