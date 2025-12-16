import { EditLoanForm } from "../components/edit-loan-form";
import type { Route } from "./+types/edit-loan";

export default function EditLoanPage(props: Route.ComponentProps) {
	return <EditLoanForm id={props.params.id} />;
}
