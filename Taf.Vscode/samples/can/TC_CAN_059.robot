*** Settings ***
    Documentation        验证 gateway.dbc 中 SeatMsg.SeatVentFL（左前座椅通风）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN SeatMsg.SeatVentFL 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 SeatMsg.SeatVentFL（左前座椅通风）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_059] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / SeatMsg (0x10D)
    [Teardown]    Log    [TC_CAN_059] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.SeatMsg.SeatVentFL
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.SeatMsg}    ${CAN.Gateway.SeatMsg.SeatVentFL}    >= 0
    Log    CAN.Gateway.SeatMsg.SeatVentFL 断言通过: >= 0

*** Keywords ***
