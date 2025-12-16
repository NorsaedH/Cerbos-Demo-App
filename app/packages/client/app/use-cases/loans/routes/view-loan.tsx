import { LoanDetail } from "../components/loan-detail";
import type { Route } from "./+types/view-loan";

export default function LoanDetailPage(props: Route.ComponentProps) {
	return <LoanDetail id={props.params.id} />;
}
