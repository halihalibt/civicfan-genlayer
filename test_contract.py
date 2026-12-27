"""Replay recorded model facts offline. The host double does not emulate GenVM."""
import json
import sys
import unittest
from pathlib import Path
from types import ModuleType, SimpleNamespace
from itertools import combinations, product


class Return:
    def __init__(self, result):
        self.calldata = result


def consensus(leader, validator):
    proposed = leader()
    assert validator(Return(proposed))
    assert not validator(Return("null"))
    assert not validator(ValueError())
    return proposed


host = ModuleType("genlayer")
host.gl = SimpleNamespace(
    Contract=object,
    public=SimpleNamespace(view=lambda f: f, write=lambda f: f),
    vm=SimpleNamespace(UserError=ValueError, Return=Return, run_nondet_unsafe=consensus),
    nondet=SimpleNamespace(),
    message=SimpleNamespace(sender_address=SimpleNamespace()),
)
host.TreeMap = dict
host.u32 = int
sys.modules["genlayer"] = host
import contract as c



def person(i):
    return "0x" + str(i) * 40


def sign(i):
    host.gl.message.sender_address.as_hex = person(i)


def model(answer):
    host.gl.nondet.exec_prompt = lambda *a, **k: answer


class Checks(unittest.TestCase):
    def setUp(self):
        self.app = c.CivicFan()
        self.app.archive = {}
        sign(1)
        self.app.convene("Council", list("ABCDE"), [0, 1], [person(i) for i in range(2, 6)], person(6))

    def state(self):
        return json.loads(self.app.inspect(1))

    def fill(self):
        for i, letter in enumerate(["I support A and B", "I nominate A and B",
                                    "I support C and D", "D yes, C if amended"], 2):
            sign(i)
            self.app.endorse(1, letter)

    def test_only_own_signed_slot(self):
        with self.assertRaises(ValueError):
            self.app.endorse(1, "Clerk attempting to vote")
        sign(3)
        self.app.endorse(1, "I endorse C")
        with self.assertRaises(ValueError):
            self.app.endorse(1, "Replace previous")
        with self.assertRaises(ValueError):
            self.app.assess(1, 1)
        self.assertEqual(self.state()["letters"], ["", "I endorse C", "", ""])

    def test_disjoint_roles(self):
        with self.assertRaises(ValueError):
            self.app.convene("Council", list("ABCDE"), [0, 1], [person(2)] * 4, person(6))
        with self.assertRaises(ValueError):
            self.app.convene("Council", list("ABCDE"), [0, 1], [person(i) for i in range(1, 5)], person(6))

    def test_semantic_equivalence_and_material_dissent(self):
        outputs = iter([{"rows": ["YY---"]}, {"rows": ["NN---"]}])
        host.gl.nondet.exec_prompt = lambda *a, **k: next(outputs)
        self.assertEqual(c.decide("test", lambda x: c.approvals(x, 1)), ["11000"])
        self.fill()
        votes = iter(["--CY-", "--YY-"])
        host.gl.nondet.exec_prompt = lambda *a, **k: {"rows": ["YY---", "NN---", "--YY-", next(votes)]}
        with self.assertRaises(AssertionError):
            self.app.assess(1, 1)
        self.assertEqual(self.state()["state"], "SUBMITTED")

    def test_correction_and_signoff(self):
        self.fill()
        model({"rows": ["YY---", "NN---", "--YY-", "--CY-"]})
        self.app.assess(1, 1)
        self.assertEqual(self.state()["state"], "CLARIFY")
        sign(2)
        with self.assertRaises(ValueError):
            self.app.clarify(1, 1, "Change another vote")
        sign(5)
        self.app.clarify(1, 1, "C and D unconditionally")
        self.assertEqual(self.state()["history"][0]["original"], "D yes, C if amended")
        with self.assertRaises(ValueError):
            self.app.assess(1, 1)
        model({"rows": ["YY---", "NN---", "--YY-", "--YY-"]})
        self.app.assess(1, 2)
        self.assertEqual(self.state()["state"], "REPAIR")
        with self.assertRaises(ValueError):
            self.app.countersign(1, 2, [0, 2])
        sign(6)
        for rev, slate in [(1, [0, 2]), (2, [0, 1])]:
            with self.assertRaises(ValueError):
                self.app.countersign(1, rev, slate)
        self.app.countersign(1, 2, [0, 2])
        self.assertEqual(self.state()["state"], "PUBLISHED")
        with self.assertRaises(ValueError):
            self.app.countersign(1, 2, [0, 2])

    def test_invalid_ballots(self):
        for value in ["10101", "111", "0002?", 5]:
            with self.assertRaises(ValueError):
                c.approvals({"rows": [value]}, 2 if value == "10101" else 1)

    def test_compare_against_all_coalitions(self):
        import random
        rng = random.Random(199)
        for _ in range(50):
            rows = ["".join(rng.choices("01", k=5)) for _ in range(6)]
            for k in (2, 3):
                for seats in combinations(range(5), k):
                    fails = False
                    for size in range(1, 7):
                        for bloc in combinations(rows, size):
                            common = sum(all(row[j] == "1" for row in bloc) for j in range(5))
                            owed = min(common, size * k // 6)
                            if all(sum(r[j] == "1" for j in seats) < owed for r in bloc):
                                fails = True
                                break
                        if fails:
                            break
                    self.assertEqual(bool(c.breach(rows, seats)), fails)
                result = c.audit(rows, list(range(k)))
                self.assertIsNone(c.breach(rows, result["recommended"]))
