import { Routes, Route, Navigate } from 'react-router-dom';
import { PrivateRoute } from '@/components/PrivateRoute';
import { RoleRoute } from '@/components/RoleRoute';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { UsersPage } from '@/pages/UsersPage';
import { AuditPage } from '@/pages/AuditPage';
import { SessionsPage } from '@/pages/SessionsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { PublicRoute } from './components/PublicRoute';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlayPage } from '@/pages/PlayPage';
import { BattlePage } from '@/pages/BattlePage';
import { MultiplayerPage } from '@/pages/MultiplayerPage';
import { RoomPage } from '@/pages/RoomPage';

export default function App() {
    return (
        <Routes>
            {/* Rotas públicas — redireciona para dashboard se já estiver logado */}
            <Route element={<PublicRoute />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} /> 
            </Route>

            {/* Rotas privadas — exigem login */}
            <Route element={<PrivateRoute />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/play" element={<PlayPage mode='quick' />} />
                <Route path="/play/campaign" element={<PlayPage mode='campaign' />} />
                <Route path="/play/tutorial" element={<PlayPage mode='tutorial' />} />
                <Route path="/play/collection" element={<PlayPage mode='collection' />} />
                <Route path="/play/achievements" element={<PlayPage mode='achievements' />} />
                <Route path="/play/shop" element={<PlayPage mode='shop' />} />
                <Route path="/play/tower" element={<PlayPage mode='tower' />} />
                <Route path="/play/challenge" element={<PlayPage mode='challenge' />} />
                <Route path="/play/raid" element={<PlayPage mode='raid' />} />
                <Route path="/play/pass" element={<PlayPage mode='pass' />} />
                <Route path="/play/history" element={<PlayPage mode='history' />} />
                <Route path="/play/missions" element={<PlayPage mode='missions' />} />
                <Route path="/battle/:id" element={<BattlePage />} />
                <Route path="/replay/:id" element={<BattlePage replay />} />
                <Route path="/watch/:id" element={<BattlePage spectate />} />
                <Route path="/multiplayer" element={<MultiplayerPage mode='casual' />} />
                <Route path="/multiplayer/ranked" element={<MultiplayerPage mode='ranked' />} />
                <Route path="/multiplayer/collection" element={<MultiplayerPage mode='collection' />} />
                <Route path="/multiplayer/leaderboard" element={<MultiplayerPage mode='leaderboard' />} />
                <Route path="/multiplayer/friends" element={<MultiplayerPage mode='friends' />} />
                {/* A ranqueada era uma página própria: o endereço antigo leva à aba nova. */}
                <Route path="/ranked" element={<Navigate to="/multiplayer/ranked" replace />} />
                <Route path="/room/:code" element={<RoomPage />} />
                {/* O tutorial era uma página própria: o endereço antigo leva à aba do single player. */}
                <Route path="/tutorial" element={<Navigate to="/play/tutorial" replace />} />
                <Route path="/sessions" element={<SessionsPage />} />
                <Route path="/profile" element={<ProfilePage />} />

                {/* Rotas restritas — exigem administrator ou god */}
                <Route element={<RoleRoute allowedRoles={['administrator', 'god']}/>}>
                    <Route path="/users" element={<UsersPage />} />
                    <Route path="/audit" element={<AuditPage />} />
                </Route>
            </Route>

            {/* Páginas de erro */}
            <Route path="/403" element={<ForbiddenPage />} />
            <Route path="/404" element={<NotFoundPage />} />

            {/* Qualquer rota desconhecida vai para o 404 */}
            <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
    );
}