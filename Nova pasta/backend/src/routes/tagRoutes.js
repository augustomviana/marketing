import express from 'express';
import * as controller from '../controllers/tagController.js';

const router = express.Router();

router.get('/', controller.getTags);
router.post('/', controller.addTag);
router.delete('/:tagId', controller.removeTag);

export default router;

