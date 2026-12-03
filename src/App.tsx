import { Navigate, Route, Routes } from "react-router-dom";
import { Guest, Shell } from "./components/Shell";
import { ForgotPage, LandingPage, LoginPage, SignupPage } from "./pages/AuthPages";
import { CardPage, MerchantPayPage } from "./pages/CardPages";
import { HomePage } from "./pages/HomePage";
import {
  CryptoPage,
  HelpPage,
  NotificationsPage,
  NotifSettingsPage,
  OffersPage,
  PrivacyPage,
  QrPage,
  RequestsPage,
  ScanPage,
  SecurityPage,
  SettingsPage,
  VerifyPage,
} from "./pages/MorePages";
import { PayPage } from "./pages/PayPage";
import { EditProfilePage, FriendsPage, MePage, SearchPage, UserPage } from "./pages/PeoplePages";
import { TxPage } from "./pages/TxPage";
import { AddMoneyPage, CashOutPage, HistoryPage, MethodsPage, WalletPage } from "./pages/WalletPages";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Guest><LandingPage /></Guest>} />
      <Route path="/login" element={<Guest><LoginPage /></Guest>} />
      <Route path="/signup" element={<Guest><SignupPage /></Guest>} />
      <Route path="/forgot" element={<Guest><ForgotPage /></Guest>} />
      <Route element={<Shell />}>
        <Route path="/home" element={<HomePage />} />
        <Route path="/pay" element={<PayPage />} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="/wallet/add" element={<AddMoneyPage />} />
        <Route path="/wallet/cashout" element={<CashOutPage />} />
        <Route path="/wallet/methods" element={<MethodsPage />} />
        <Route path="/wallet/history" element={<HistoryPage />} />
        <Route path="/card" element={<CardPage />} />
        <Route path="/card/pay" element={<MerchantPayPage />} />
        <Route path="/you" element={<MePage />} />
        <Route path="/you/edit" element={<EditProfilePage />} />
        <Route path="/u/:username" element={<UserPage />} />
        <Route path="/tx/:id" element={<TxPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/friends" element={<FriendsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/requests" element={<RequestsPage />} />
        <Route path="/qr" element={<QrPage />} />
        <Route path="/scan" element={<ScanPage />} />
        <Route path="/crypto" element={<CryptoPage />} />
        <Route path="/offers" element={<OffersPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/privacy" element={<PrivacyPage />} />
        <Route path="/settings/security" element={<SecurityPage />} />
        <Route path="/settings/notifications" element={<NotifSettingsPage />} />
        <Route path="/help" element={<HelpPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
