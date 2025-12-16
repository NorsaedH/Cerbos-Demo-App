import { PatientDetail } from "../components/patient-detail";
import type { Route } from "./+types/view-patient";

export default function PatientDetailPage(props: Route.ComponentProps) {
	return <PatientDetail id={props.params.id} />;
}
