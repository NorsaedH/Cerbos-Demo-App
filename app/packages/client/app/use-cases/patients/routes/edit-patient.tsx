import { EditPatientForm } from "../components/edit-patient-form";
import type { Route } from "./+types/edit-patient";

export default function EditPatientPage(props: Route.ComponentProps) {
	return <EditPatientForm id={props.params.id} />;
}
