import { ClaimDetail } from "../components/claim-detail";
import type { Route } from "./+types/view-claim";

export default function ClaimDetailPage(props: Route.ComponentProps) {
	return <ClaimDetail id={props.params.id} />;
}
