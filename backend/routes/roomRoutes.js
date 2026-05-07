import express from 'express';
import { createRoom, getRooms, updateRoom, deleteRoom } from '../controllers/modifier/roomController.js';

const router = express.Router();

router.post('/createRoom', createRoom);
router.get('/getRooms', getRooms);
router.put('/:id', updateRoom);
router.delete('/:id', deleteRoom);

export default router;