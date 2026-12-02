'use client'
import {Avatar, Badge, Box, Button, Flex, Grid, GridItem, Heading, Switch, Text} from '@chakra-ui/react'
import {useMemo, useState} from 'react'
import {OddsTeam, seedTeams, winProbability} from '../../utility/playoffOdds'

interface ScenarioGame {
	week: number
	a: number
	b: number
}

interface Props {
	teams: OddsTeam[]
	teamNames: Map<number, string>
	teamAvatars: Map<number, string>
	divisionCount: number
	divisionNames: Record<string, string>
	divisionAvatars: Record<string, string>
	games: ScenarioGame[]
	incompleteSchedule: boolean
	hasRemaining: boolean
	playoffTeams: number
	divisionSpots: number
	divisionWinnersFirst: boolean
}

const gameKey = ({week, a, b}: ScenarioGame) => `${week}-${Math.min(a, b)}-${Math.max(a, b)}`
const record = (team: OddsTeam) => `${team.wins}-${team.losses}${team.ties > 0 ? `-${team.ties}` : ''}`
const selectedWinner = (game: ScenarioGame, picks: Record<string, number | null>, predictions: Map<string, number>) => {
	const override = picks[gameKey(game)]
	return override === undefined ? predictions.get(gameKey(game)) : override
}

const PlayoffScenario = ({
	teams, teamNames, teamAvatars, divisionCount, divisionNames, divisionAvatars, games, incompleteSchedule, hasRemaining,
	playoffTeams, divisionSpots, divisionWinnersFirst,
}: Props) => {
	const [picks, setPicks] = useState<Record<string, number | null>>({})
	const [showDivisions, setShowDivisions] = useState(true)
	const name = (id: number) => teamNames.get(id) ?? `Team ${id}`
	const currentTeams = new Map(teams.map((team) => [team.id, team]))
	const predictions = useMemo(() => {
		const byId = new Map(teams.map((team) => [team.id, team]))
		const winners = new Map<string, number>()
		games.forEach((game) => {
			const a = byId.get(game.a)
			const b = byId.get(game.b)
			if (!a || !b) return
			const probability = winProbability(a, b)
			if (probability > 0.5) winners.set(gameKey(game), game.a)
			else if (probability < 0.5) winners.set(gameKey(game), game.b)
		})
		return winners
	}, [teams, games])
	const {standings, picked} = useMemo(() => {
		const records = teams.map((team) => ({...team}))
		const byId = new Map(records.map((team) => [team.id, team]))
		let picked = 0
		games.forEach((game) => {
			const winner = selectedWinner(game, picks, predictions)
			if (winner !== game.a && winner !== game.b) return
			const winningTeam = byId.get(winner)
			const losingTeam = byId.get(winner === game.a ? game.b : game.a)
			if (!winningTeam || !losingTeam) return
			winningTeam.wins++
			losingTeam.losses++
			picked++
		})
		const order = seedTeams({
			wins: records.map((team) => team.wins + team.ties / 2),
			pf: records.map((team) => team.pf),
			divisionIds: records.map((team) => team.divisionId),
			playoffTeams,
			divisionSpots,
			divisionWinnersFirst,
		})
		return {standings: order.map((index) => records[index]), picked}
	}, [teams, games, picks, predictions, playoffTeams, divisionSpots, divisionWinnersFirst])

	const weeks = Array.from(new Set(games.map((game) => game.week))).sort((a, b) => a - b)
	const complete = hasRemaining && !incompleteSchedule && games.length > 0 && picked === games.length
	const groupedStandings = new Map<number | undefined, {team: OddsTeam; seed: number}[]>()
	standings.forEach((team, index) => {
		const division = typeof team.divisionId === 'number' && Number.isInteger(team.divisionId) &&
			team.divisionId >= 1 && team.divisionId <= divisionCount
			? team.divisionId : undefined
		const group = divisionCount > 1 && showDivisions ? division : undefined
		const members = groupedStandings.get(group) ?? []
		members.push({team, seed: index + 1})
		groupedStandings.set(group, members)
	})
	const groups = Array.from(groupedStandings.entries()).sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))

	return (
		<Box bg='surface.1' borderRadius='md' p={[2, 4]}>
			<Flex justify='space-between' align='center' gap={3} wrap='wrap' mb={3}>
				<Box>
					<Heading size='md' color='white'>Playoff Scenario</Heading>
					<Text fontSize='xs' color='textTheme.mediumEmphasis'>
						{hasRemaining ? `${picked} of ${games.length} available games picked` : 'Regular season complete. No games left to pick.'}
					</Text>
				</Box>
				<Button size='xs' variant='outline' colorScheme='teal' isDisabled={Object.keys(picks).length === 0} onClick={() => setPicks({})}>
					Reset to predictions
				</Button>
			</Flex>
			{incompleteSchedule && (
				<Text color='yellow.300' fontSize='sm' mb={3}>
					Some remaining matchups are unavailable or unpaired. The scenario may be incomplete.
				</Text>
			)}
			<Flex gap={4} direction={['column', 'column', 'row']} align='stretch'>
				<Box bg='surface.2' borderRadius='md' p={3} flex={1} minW={0}>
					<Heading size='sm' color='white' mb={2}>Remaining matchups</Heading>
					{weeks.length > 0 && (
						<Box fontSize='xs' color='textTheme.mediumEmphasis'>
							<Text>Favorites are selected using the matchup predictor. Equal chances have no default winner.</Text>
							<Text>Records shown are current, before scenario picks.</Text>
						</Box>
					)}
					{weeks.length === 0 && (
						<Text fontSize='sm' color='textTheme.mediumEmphasis'>
							{hasRemaining ? 'No paired matchups available.' : 'No regular-season matchups remaining.'}
						</Text>
					)}
					{weeks.map((week) => (
						<Box
							as='section'
							aria-labelledby={`scenario-week-${week}`}
							key={week}
							mt={4}
							p={[2, 3]}
							bg='surface.1'
							border='1px solid'
							borderColor='whiteAlpha.200'
							borderLeft='3px solid'
							borderLeftColor='secondary.300'
							borderRadius='md'
						>
							<Heading
								as='h3'
								id={`scenario-week-${week}`}
								fontSize='md'
								color='secondary.100'
								mb={3}
							>
								Week {week}
							</Heading>
							{games.filter((game) => game.week === week).map((game) => (
								<Box key={gameKey(game)} mb={2}>
									<Flex gap={2} align='center' wrap='wrap'>
										{[game.a, game.b].map((id, index) => {
											const currentTeam = currentTeams.get(id)
											return <Flex key={id} align='center' gap={2} minW={0} maxW='100%'>
												{index === 1 && <Text color='textTheme.mediumEmphasis' fontSize='xs'>vs</Text>}
												<Button
													size='sm'
													h='auto'
													minH='32px'
													maxW='100%'
													py={1}
													colorScheme='teal'
													variant={selectedWinner(game, picks, predictions) === id ? 'solid' : 'outline'}
													aria-label={`Week ${week}: pick ${name(id)} over ${name(id === game.a ? game.b : game.a)}${currentTeam ? `, current record ${record(currentTeam)}` : ''}`}
													aria-pressed={selectedWinner(game, picks, predictions) === id}
													onClick={() => setPicks((previous) => {
														const next = {...previous}
														const selection = selectedWinner(game, previous, predictions) === id ? null : id
														if (selection === predictions.get(gameKey(game))) delete next[gameKey(game)]
														else next[gameKey(game)] = selection
														return next
													})}
												>
													<Avatar size='2xs' src={teamAvatars.get(id)} name={name(id)} mr={2} flexShrink={0} />
													<Text overflowWrap='anywhere' whiteSpace='normal'>{name(id)}</Text>
													{currentTeam && <Text ml={2} whiteSpace='nowrap'>{record(currentTeam)}</Text>}
												</Button>
											</Flex>
										})}
									</Flex>
									<Text fontSize='xs' color='textTheme.mediumEmphasis' mt={1}>
										{selectedWinner(game, picks, predictions) == null ? 'No winner selected' : picks[gameKey(game)] === undefined ? 'Predicted winner' : 'Your pick'}
									</Text>
								</Box>
							))}
						</Box>
					))}
				</Box>
				<Box bg='surface.2' borderRadius='md' p={[3, 4]} flex={1} minW={0}>
					<Heading size='sm' color='white' mb={1}>
						{!hasRemaining ? 'Current standings' : complete ? 'Scenario final standings' : 'Scenario standings'}
					</Heading>
					{divisionCount > 1 && (
						<Flex align='center' gap={2} my={3}>
							<Switch
								id='scenario-show-divisions'
								size='sm'
								colorScheme='teal'
								isChecked={showDivisions}
								onChange={(event) => setShowDivisions(event.target.checked)}
							/>
							<Text as='label' htmlFor='scenario-show-divisions' color='white' fontSize='xs'>Show divisions</Text>
						</Flex>
					)}
					<Text fontSize='xs' color='textTheme.mediumEmphasis' mb={3}>
						{!hasRemaining ? 'Regular season complete.' : complete ? 'All available games selected; predictions are not results.' : 'Unpicked games are not included; standings are not final.'}
					</Text>
					{groups.map(([division, members]) => {
						const grouped = divisionCount > 1 && showDivisions
						const title = grouped
							? division == undefined ? 'Unassigned division' : divisionNames[division] || `Division ${division}`
							: 'Overall standings'
						return (
						<Box key={division ?? 'unassigned'} role='group' aria-label={title} mt={3} bg='surface.1' border='1px solid' borderColor='whiteAlpha.200' borderRadius='lg' overflow='hidden'>
							<Flex align='center' gap={2} px={[2, 3]} pt={3} pb={2}>
								{grouped && <Avatar size='xs' name={title} src={division == undefined ? undefined : divisionAvatars[division]} aria-hidden='true' />}
								<Text fontSize='xs' fontWeight='bold' color='textTheme.highEmphasis'>{title}</Text>
							</Flex>
							<Grid
								templateColumns={['30px 24px minmax(0, 1fr) 40px 52px', '30px 28px minmax(0, 1fr) 52px 52px']}
								gap={[1, 2]}
								alignItems='center'
								px={[2, 3]}
								pb={2}
								color='textTheme.mediumEmphasis'
								fontSize={['9px', '10px']}
								fontWeight='bold'
								textTransform='uppercase'
								letterSpacing={['normal', 'wide']}
							>
								<Text textAlign='center' whiteSpace='nowrap'>Seed</Text>
								<GridItem colSpan={2}>Team</GridItem>
								<Text textAlign='center' whiteSpace='nowrap'>Status</Text>
								<Text textAlign='right'>Record</Text>
							</Grid>
							{members.map(({team, seed}) => (
								<Grid
									key={team.id}
									templateColumns={['30px 24px minmax(0, 1fr) 40px 52px', '30px 28px minmax(0, 1fr) 52px 52px']}
									gap={[1, 2]}
									alignItems='center'
									px={[2, 3]}
									py={2}
									borderTop='1px solid'
									borderColor='whiteAlpha.100'
									bg={seed <= playoffTeams ? 'whiteAlpha.50' : 'transparent'}
									color='white'
									fontSize='sm'
								>
									<Text textAlign='center' color={seed <= playoffTeams ? 'secondary.200' : 'textTheme.mediumEmphasis'} fontWeight='bold'>
										{seed}
									</Text>
									<Avatar size='xs' src={teamAvatars.get(team.id)} name={name(team.id)} aria-hidden='true' />
									<Text minW={0} overflowWrap='anywhere' fontWeight='medium'>{name(team.id)}</Text>
									<Badge colorScheme={seed <= playoffTeams ? 'teal' : 'gray'} borderRadius='full' textAlign='center' fontSize='10px'>
										{seed <= playoffTeams ? 'IN' : 'OUT'}
									</Badge>
									<Text textAlign='right' fontWeight='semibold' sx={{fontVariantNumeric: 'tabular-nums'}} whiteSpace='nowrap'>
										{record(team)}
									</Text>
								</Grid>
							))}
						</Box>
					)})}
					<Text fontSize='xs' color='textTheme.mediumEmphasis' mt={3}>
						Numbers are overall seeds. IN and OUT reflect these standings, not a clinch. Uses the applied playoff and division settings.
						Ties in record use current points for; future scoring can change tiebreaks. Only head-to-head games are included.
					</Text>
				</Box>
			</Flex>
		</Box>
	)
}

export default PlayoffScenario
