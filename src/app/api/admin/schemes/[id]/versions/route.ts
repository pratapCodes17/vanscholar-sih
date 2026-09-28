import { NextResponse } from "next/server";
import { createDraftVersion } from "@/lib/policy/admin-policy";
import { policyError, requirePolicyAdminApi } from "@/lib/policy/api";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { const auth = await requirePolicyAdminApi("policy-version-create"); if (!auth.session) return auth.response!; const { id } = await params; const payload = await request.json().catch(() => ({})); try { const version = await createDraftVersion(auth.session, id, typeof payload.sourceVersionId === "string" ? payload.sourceVersionId : undefined); return NextResponse.json({ version }, { status: 201 }); } catch (error) { return policyError(error); } }
