import { useAuth } from '../context/AuthContext';
import RequesterView from './allocation/RequesterView';
import ManagerAllocationView from './allocation/ManagerAllocationView';

export default function Allocation() {
  const { employee } = useAuth();
  const role = employee?.role;
  const isRequester    = role === 'Employee' || role === 'Department Head';
  const canReturn      = ['Admin', 'Asset Manager'].includes(role);
  const isAssetManager = ['Admin', 'Asset Manager'].includes(role);

  if (isRequester) return <RequesterView employee={employee} />;
  return <ManagerAllocationView canReturn={canReturn} isAssetManager={isAssetManager} employee={employee} />;
}
