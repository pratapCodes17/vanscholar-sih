import { NextResponse } from "next/server";
import { updateDraftVersion } from "@/lib/policy/admin-policy";
import { policyError, requirePolicyAdminApi } from "@/lib/policy/api";
import { policyVersionSchema, toPolicyVersionInput } from "@/lib/policy/schemas";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) { const auth = await requirePolicyAdminApi("policy-version-edit"); if (!auth.session) return auth.response!; const parsed = policyVersionSchema.safeParse(await request.json().catch(() => null)); if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the policy version." }, { status: 400 }); const { id } = await params; try { const version = await updateDraftVersion(auth.session, id, toPolicyVersionInput(parsed.data)); return NextResponse.json({ version }); } catch (error) { return policyError(error); } }
