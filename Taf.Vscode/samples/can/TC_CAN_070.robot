*** Settings ***
    Documentation        验证 gateway.dbc 中 ABSMsg.ABSFault（ABS故障）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN ABSMsg.ABSFault 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 ABSMsg.ABSFault（ABS故障）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_070] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / ABSMsg (0x110)
    [Teardown]    Log    [TC_CAN_070] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.ABSMsg.ABSFault
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.ABSMsg}    ${CAN.Gateway.ABSMsg.ABSFault}    >= 0
    Log    CAN.Gateway.ABSMsg.ABSFault 断言通过: >= 0

*** Keywords ***
