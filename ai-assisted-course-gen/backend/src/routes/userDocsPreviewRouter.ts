//backend/src/routes/userDocsPreviewRouter.ts
import { Router, Request, Response } from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import { userAuth } from "../middleware/authUser.js";
import { ensureUserMkDocs, waitForMkDocs, resetUserWorkspace, clearMkDocsReady, markMkDocsReady } from "../controllers/userWorkspaceController.js";
import { mapBasicAuth } from "../middleware/mapBasicAuth.js";
import { whoAmI } from "../controllers/whoAmI.js";
import { StatusCodes } from "http-status-codes";
import { NotFound } from '../errors/index.js'

const router = Router();

router.use(
  userAuth,
  mapBasicAuth("user")
);

router.post("/reset", async (req, res) => {
  const username = req.session.user!.username;

  await resetUserWorkspace(username);
  await waitForMkDocs(username);

  res.json({ ok: true });
});

router.get("/", (req, res) => {
  res.redirect(302, req.originalUrl + "/");
});

router.use("/", async (req, res, next) => {
  const username = req.session.user?.username;

  if (!username) {
    throw new NotFound("Username not found", StatusCodes.NOT_FOUND)
  }

  await ensureUserMkDocs(username)
  const ready = await waitForMkDocs(username)

  if (!ready) {
    return res.status(202).json({ status: "Copying files to the workspace, please wait..." });
  }

  return createProxyMiddleware({
    target: `http://mkdocs-user-${username}:8000`,
    changeOrigin: true,
    ws: true,
    pathRewrite: {
      "^/api/user/docs/preview": "",
    },
  })(req, res, next);
});



// Local

// router.use("/", async (req: Request, res: Response, next) => {
//   const username = req.session?.user?.username;
//   if (!username) return res.sendStatus(401);

//   const port = getUserPort(username);
//   await startUserMkDocsServer(username, port);

//   try {
//     await waitForMkDocs(port);
//   } catch (err) {
//     return res.status(503).send("Docs starting, please retry");
//   }


//   return createProxyMiddleware({
//     target: `http://127.0.0.1:${port}`,
//     changeOrigin: true,
//     ws: true,
//     pathRewrite: {
//       "^/api/user/docs/preview": "",
//     },
//   })(req, res, next);
// });

export default router;