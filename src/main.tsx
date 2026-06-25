// frontend/src/main.tsx

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { WhatsappProvider } from "@/contexts/WhatsappProvider";
import { ContactsProvider } from "@/contexts/ContactsProvider";
import { GroupsProvider } from "@/contexts/GroupsProvider"; // NOVO
import { ConversationsProvider } from "@/contexts/ConversationsProvider";
import { ConversationMessagesProvider } from "@/contexts/ConversationMessagesProvider";
import { CampaignsProvider } from "@/contexts/CampaignsProvider";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <WhatsappProvider>
          <ContactsProvider>
            <GroupsProvider>
              <ConversationsProvider>
                <ConversationMessagesProvider>
                  <CampaignsProvider>
                    <App />
                  </CampaignsProvider>
                </ConversationMessagesProvider>
              </ConversationsProvider>
            </GroupsProvider>
          </ContactsProvider>
        </WhatsappProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
