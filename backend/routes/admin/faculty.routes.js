import express from 'express';
import { createFaculty, getFaculties, getFacultyById, updateFaculty, deleteFaculty } from '../../controllers/admin/faculty.controller.js';

const router = express.Router();

router.post('/createFaculty', createFaculty);
router.get('/getFaculty', getFaculties);
router.get('/:id', getFacultyById);
router.put('/:id', updateFaculty);
router.delete('/:id', deleteFaculty);

export default router;
