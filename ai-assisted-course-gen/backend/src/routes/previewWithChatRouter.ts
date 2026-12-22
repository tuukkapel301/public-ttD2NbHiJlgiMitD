import { Router, Request, Response } from "express";

const router = Router();


// // router.ts
// router.get("/docs", (req, res) => {
//   res.send(`
// <!DOCTYPE html>
// <html>
// <head>
//   <meta charset="utf-8" />
//   <title>Docs + Chat</title>
//   <style>
//     html, body {
//       margin: 0;
//       padding: 0;
//       height: 100%;
//       overflow: hidden;
//     }

//     iframe {
//       border: none;
//     }

//     #docs {
//       width: 100%;
//       height: 100%;
//     }

//     #toggle-chat {
//       position: fixed;
//       bottom: 0;
//       right: 0;
//       width: 90px;
//       height: 35px;
//       z-index: 2000;
//       background: #2563eb;
//       color: #fff;
//       border: none;
//       cursor: pointer;
//     }

//     /* Chat wrapper */
//     #chat-wrapper {
//       position: fixed;
//       bottom: 0;
//       right: 0;
//       width: 360px;
//       max-width: 98%;
//       height: 100%;
//       display: none;
//       z-index: 1500;
//       background: #111;
//       box-shadow: -2px 0 10px rgba(0,0,0,0.4);
//       pointer-events: none;
//     }

//     /* Resizer */
//     #chat-resizer {
//       position: absolute;
//       left: 0;
//       top: 0;
//       width: 6px;
//       height: 100%;
//       cursor: col-resize;
//       z-index: 2;
//       pointer-events: auto;
//     }

//     /* Chat iframe */
//     #chat-frame {
//       position: absolute;
//       top: 0;
//       right: 0;
//       bottom: 10px;
//       width: 100%;
//       height: 100%;
//       z-index: 1;
//       pointer-events: auto;
//     }
//   </style>
// </head>
// <body>

//   <iframe id="docs" src="/api/docs/preview/" tabindex="0"></iframe>
//   <button id="toggle-chat">💬 Chat</button>

//   <div id="chat-wrapper">
//     <div id="chat-resizer"></div>
//     <iframe
//       id="chat-frame"
//       src="http://localhost:5173?page=/docs">
//     </iframe>
//   </div>

//   <script>
//     const toggle = document.getElementById('toggle-chat');
//     const chatWrapper = document.getElementById('chat-wrapper');
//     const chatFrame = document.getElementById('chat-frame');
//     const resizer = document.getElementById('chat-resizer');

//     let chatOpen = false;
//     let isResizing = false;

//     toggle.addEventListener('click', () => {
//       chatOpen = !chatOpen;
//       chatWrapper.style.display = chatOpen ? 'block' : 'none';
//       toggle.textContent = chatOpen ? '✖ Chat' : '💬 Chat';
//     });

//     resizer.addEventListener('pointerdown', (e) => {
//       isResizing = true;
//       resizer.setPointerCapture(e.pointerId);
//       document.body.style.cursor = 'col-resize';
//       document.body.style.userSelect = 'none';
//       chatFrame.style.pointerEvents = 'none';
//     });

//     resizer.addEventListener('pointermove', (e) => {
//       if (!isResizing) return;
//       const newWidth = window.innerWidth - e.clientX;
//       chatWrapper.style.width = Math.max(75, newWidth) + 'px';
//     });

//     resizer.addEventListener('pointerup', () => {
//       isResizing = false;
//       document.body.style.cursor = '';
//       document.body.style.userSelect = '';
//       chatFrame.style.pointerEvents = '';
//       chatFrame.focus()
//     });

    
//   </script>

// </body>
// </html>
//   `);
// });

// router.get("/files/:filename", (req, res) => {
//   res.send(`
// <!DOCTYPE html>
// <html>
// <head>
//   <meta charset="utf-8" />
//   <title>Files + Chat</title>
//   <style>
//     html, body {
//       margin: 0;
//       padding: 0;
//       height: 100%;
//       overflow: hidden;
//     }

//     iframe {
//       border: none;
//     }

//     #docs {
//       width: 100%;
//       height: 100%;
//     }

//     #toggle-chat {
//       position: fixed;
//       bottom: 0;
//       right: 0;
//       width: 90px;
//       height: 35px;
//       z-index: 2000;
//       background: #2563eb;
//       color: #fff;
//       border: none;
//       cursor: pointer;
//     }

//     /* Chat wrapper */
//     #chat-wrapper {
//       position: fixed;
//       bottom: 0;
//       right: 0;
//       width: 360px;
//       max-width: 98%;
//       height: 100%;
//       display: none;
//       z-index: 1500;
//       background: #111;
//       box-shadow: -2px 0 10px rgba(0,0,0,0.4);
//       pointer-events: none;
//     }

//     /* Resizer */
//     #chat-resizer {
//       position: absolute;
//       left: 0;
//       top: 0;
//       width: 6px;
//       height: 100%;
//       cursor: col-resize;
//       z-index: 2;
//       pointer-events: auto;
//     }

//     /* Chat iframe */
//     #chat-frame {
//       position: absolute;
//       top: 0;
//       right: 0;
//       bottom: 10px;
//       width: 100%;
//       height: 100%;
//       z-index: 1;
//       pointer-events: auto;
//     }
//   </style>
// </head>
// <body>

//   <iframe id="docs" src="/api/files/preview/${req.params.filename}" tabindex="0"></iframe>
//   <button id="toggle-chat">💬 Chat</button>

//   <div id="chat-wrapper">
//     <div id="chat-resizer"></div>
//     <iframe
//       id="chat-frame"
//       src="http://localhost:5173?page=/files/${req.params.filename}">
//     </iframe>
//   </div>

//   <script>
//     const toggle = document.getElementById('toggle-chat');
//     const chatWrapper = document.getElementById('chat-wrapper');
//     const chatFrame = document.getElementById('chat-frame');
//     const resizer = document.getElementById('chat-resizer');

//     let chatOpen = false;
//     let isResizing = false;

//     toggle.addEventListener('click', () => {
//       chatOpen = !chatOpen;
//       chatWrapper.style.display = chatOpen ? 'block' : 'none';
//       toggle.textContent = chatOpen ? '✖ Chat' : '💬 Chat';
//     });

//     resizer.addEventListener('pointerdown', (e) => {
//       isResizing = true;
//       resizer.setPointerCapture(e.pointerId);
//       document.body.style.cursor = 'col-resize';
//       document.body.style.userSelect = 'none';
//       chatFrame.style.pointerEvents = 'none';
//     });

//     resizer.addEventListener('pointermove', (e) => {
//       if (!isResizing) return;
//       const newWidth = window.innerWidth - e.clientX;
//       chatWrapper.style.width = Math.max(75, newWidth) + 'px';
//     });

//     resizer.addEventListener('pointerup', () => {
//       isResizing = false;
//       document.body.style.cursor = '';
//       document.body.style.userSelect = '';
//       chatFrame.style.pointerEvents = '';
//       chatFrame.focus()
//     });

    
//   </script>

// </body>
// </html>
//   `);
// });
// */

export default router;
