import { EditClaimForm } from "../components/edit-claim-form";
import type { Route } from "./+types/edit-claim";

export default function EditClaimPage(props: Route.ComponentProps) {
	return <EditClaimForm id={props.params.id} />;
}
