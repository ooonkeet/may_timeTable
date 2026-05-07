import express from "express";
import { getModifierInitialData } from "../../controllers/modifier/modifierData.controller.js";

const router = express.Router();

router.get("/", getModifierInitialData);

export default router;