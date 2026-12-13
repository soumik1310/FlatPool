const router = require('express').Router();
const c = require('../controllers/requestController');
const { protect, authorize, requireApproved } = require('../middleware/auth');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');

router.use(protect, requireApproved);

router.get('/', c.list);
router.get('/:id', c.getOne);

// Residents lodge and join requests
router.post('/', authorize('resident'), validate(schemas.createRequest), c.create);
router.post('/:id/join', authorize('resident'), c.join);
router.delete('/:id/join', authorize('resident'), c.leave);

// Only the society admin confirms, completes or cancels
router.patch('/:id/confirm', authorize('admin'), validate(schemas.confirmRequest), c.confirm);
router.patch('/:id/status', authorize('admin'), validate(schemas.updateStatus), c.updateStatus);

module.exports = router;
