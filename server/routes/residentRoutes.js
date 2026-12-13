const router = require('express').Router();
const { list, approve, remove } = require('../controllers/residentController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/', list);
router.patch('/:id/approve', approve);
router.delete('/:id', remove);

module.exports = router;
