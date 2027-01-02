import PeopleList from "./PeopleList";
import { listPublicAccommodationKarykartas } from "../../util/publicAccommodationApi";

export default function MyAccommodationKarykartas() {
  return (
    <PeopleList
      title="Karykarta"
      emptyText="No karykarta accommodation records found."
      searchPlaceholder="Name, family ID, or mobile"
      listFn={listPublicAccommodationKarykartas}
    />
  );
}
