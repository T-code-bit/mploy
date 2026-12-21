/**
 * Kids Learning Center routes for the coordinator to wire in App.tsx:
 *
 *   <Route element={<KidsLayout />}>
 *     <Route path="/kids" element={<KidsHub />} />
 *     <Route path="/kids/learn/:id" element={<KidsLearn />} />
 *     <Route path="/kids/quiz/:id" element={<KidsQuiz />} />
 *     <Route path="/kids/parent" element={<KidsParent />} />
 *   </Route>
 *
 * KidsLayout renders an <Outlet /> when no children are passed, and
 * adult Navbar/Footer/chat/promos must stay hidden on /kids/**.
 */
export { KidsHub } from "./KidsHub";
export { KidsLearn } from "./KidsLearn";
export { KidsQuiz } from "./KidsQuiz";
export { KidsParent } from "./KidsParent";
export { KidsLayout } from "@/components/kids/KidsLayout";
