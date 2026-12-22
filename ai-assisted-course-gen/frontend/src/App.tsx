import { Routes, Route } from "react-router-dom";
import { DocsPage, FilesPage, UserDocsPage } from "./pages/DocsPage";

function App() {
  return (
    <Routes>
      <Route path="/docs" element={<DocsPage />} />
      <Route path="/app" element={<UserDocsPage />} />
      <Route path="/files/docs-structure/*" element={<FilesPage />} />
      <Route path="/files/:filename" element={<FilesPage />} />
      
    </Routes>
  );
}

export default App;


// //import { useState } from "react";
// import ChatApp from "./app/ChatApp";

// export function ChatContainer() {
//   //const [chatOpen, setChatOpen] = useState(false);

//   return (
//       <ChatApp />
//   );
// }

// function App() {
//   return (
//     <div className="chat-container">
//       <ChatContainer />
//     </div>
//   )
// }

// export default App;