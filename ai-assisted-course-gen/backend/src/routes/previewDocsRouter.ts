//src/routes/previewDocsRouter
import express from "express";
import fs from "fs";
import path from "path";
import MarkdownIt from "markdown-it";
import { Request, Response } from "express";
import { APIError, BadRequest } from '../errors/index.js'
import { StatusCodes } from "http-status-codes";
import { Router } from 'express'
import { createProxyMiddleware } from 'http-proxy-middleware'
import basicAuth from 'express-basic-auth'
import { getDocsStructure } from "../controllers/localFileControllers.js";
import { adminAuth } from "../middleware/authUser.js";
import { mapBasicAuth } from "../middleware/mapBasicAuth.js";
import { whoAmI } from "../controllers/whoAmI.js";
import { resetWorkspaceToRemote } from "../controllers/gitlabController.js";

const router = Router()

// const MKDOCS_SERVER = "http://127.0.0.1:8000";
const MKDOCS_SERVER = "http://mkdocs:5002";

router.use(
  adminAuth,
  mapBasicAuth("admin")
);

router.post("/reset", async (req, res) => {
  await resetWorkspaceToRemote()

  res.json({ success: true })
})

router.get("/", (req, res) => {
  res.redirect(302, req.originalUrl + "/");
});


// 3. Proxy MkDocs roottiin (/preview/* → MkDocs /*)
router.use(
  "/",
  createProxyMiddleware({
    target: MKDOCS_SERVER,
    changeOrigin: true,
    ws: true,
    pathRewrite: {
      "^/api/docs/preview": "",
    },
  })
);


export default router

// // Proxy /api/docs/preview → mkdocs serve
// router.use(
//   "/",
//   createProxyMiddleware({
//     target: MKDOCS_SERVER,
//     changeOrigin: true,
//     ws: true,
//   })
// );

